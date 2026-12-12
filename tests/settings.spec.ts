import { expect, test, type Page } from "@playwright/test";

type Hdh = { __hdh: { log: { id: string; via: string }[] } };

async function openSettings(page: Page): Promise<void> {
  await page.locator("#btn-settings").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#settings")).toBeVisible();
}

const row = (page: Page, id: string) => page.locator('.rec-row[data-line="' + id + '"]');

test("the parent gear opens with a press-and-hold (and not with a quick tap)", async ({ page }) => {
  await page.goto("/?test=1");
  const gear = page.locator("#btn-settings");
  const box = (await gear.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(page.locator("#settings")).toBeHidden();
  await page.mouse.down();
  await expect(page.locator("#settings")).toBeVisible({ timeout: 3000 });
  await page.mouse.up();
});

test("record, hear, re-record and delete Daddy's voice (stored on the device)", async ({ page }) => {
  await page.goto("/?test=1");
  await openSettings(page);
  await expect(page.locator(".rec-row")).toHaveCount(13);
  await expect(page.locator(".rec-group")).toHaveCount(5);
  await expect(page.locator("#voice-info")).not.toBeEmpty();

  const hit1 = row(page, "hit1");
  await expect(hit1.locator("[data-status]")).toHaveText("Using the built-in Cantonese clip");
  await expect(hit1.locator('[data-act="delete"]')).toBeHidden();

  await hit1.locator('[data-act="record"]').click();
  await expect(hit1.locator("[data-status]")).toContainText("Recording");
  await expect(hit1.locator('[data-act="record"]')).toHaveText("Stop");
  await page.waitForTimeout(900);
  await hit1.locator('[data-act="record"]').click();
  await expect(hit1.locator("[data-status]")).toContainText("Your recording");
  await expect(hit1.locator('[data-act="record"]')).toHaveText("Re-record");
  await expect(hit1.locator('[data-act="delete"]')).toBeVisible();

  // It is used instead of the voice: preview plays the recording.
  await hit1.locator('[data-act="play"]').click();
  const log = await page.evaluate(() => (window as unknown as Hdh).__hdh.log);
  expect(log.at(-1)).toMatchObject({ id: "hit1", via: "recording" });

  // It survives a reload (IndexedDB).
  await page.reload();
  await openSettings(page);
  await expect(row(page, "hit1").locator("[data-status]")).toContainText("Your recording");
  await expect(row(page, "hit2").locator("[data-status]")).toHaveText("Using the built-in Cantonese clip");

  // The game uses the recordings on a hit. Record the other two first-hit lines too,
  // because the game picks a random line from the first-hit pool.
  await page.keyboard.press("Escape");
  await expect(page.locator("#settings")).toBeHidden();
  await openSettings(page);
  for (const id of ["hit1b", "hit1c"]) {
    await row(page, id).locator('[data-act="record"]').click();
    await expect(row(page, id).locator("[data-status]")).toContainText("Recording");
    await page.waitForTimeout(700);
    await row(page, id).locator('[data-act="record"]').click();
    await expect(row(page, id).locator("[data-status]")).toContainText("Your recording");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("#settings")).toBeHidden();
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "up");
  await page.locator("#hand").click();
  const log2 = await page.evaluate(() => (window as unknown as Hdh).__hdh.log);
  expect(["hit1", "hit1b", "hit1c"]).toContain(log2.at(-1)!.id);
  expect(log2.at(-1)!.via).toBe("recording");

  // A line without a recording falls back to the bundled Cantonese clip (never English speech).
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "up");
  await page.locator("#hand").click();
  await expect
    .poll(async () => (await page.evaluate(() => (window as unknown as Hdh).__hdh.log)).at(-1)!.via)
    .toBe("clip");

  // Delete it again.
  await openSettings(page);
  await row(page, "hit1").locator('[data-act="delete"]').click();
  await expect(row(page, "hit1").locator("[data-status]")).toHaveText("Using the built-in Cantonese clip");
  await page.reload();
  await openSettings(page);
  await expect(row(page, "hit1").locator("[data-status]")).toHaveText("Using the built-in Cantonese clip");
});

test("no microphone permission: a friendly message, nothing breaks", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
  });
  await page.goto("/?test=1");
  await openSettings(page);
  await row(page, "hit2").locator('[data-act="record"]').click();
  await expect(page.locator("#rec-error")).toContainText("microphone is blocked");
  await expect(row(page, "hit2").locator("[data-status]")).toHaveText("Using the built-in Cantonese clip");
  await expect(row(page, "hit2").locator('[data-act="record"]')).toBeEnabled();
});

test("no microphone at all: a friendly message", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("none", "NotFoundError"));
  });
  await page.goto("/?test=1");
  await openSettings(page);
  await row(page, "miss").locator('[data-act="record"]').click();
  await expect(page.locator("#rec-error")).toContainText("No microphone was found");
});

test("the game pauses while settings are open and carries on after", async ({ page }) => {
  await page.goto("/?test=1&down=300");
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "up");
  await openSettings(page);
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "paused");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "up");
});

test("the mute button toggles and is remembered", async ({ page }) => {
  await page.goto("/?test=1");
  const mute = page.locator("#btn-mute");
  await expect(mute).toHaveAttribute("aria-pressed", "false");
  await mute.click();
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.locator("#btn-mute")).toHaveAttribute("aria-pressed", "true");
});
