import { expect, test, type Page } from "@playwright/test";

const app = (page: Page) => page.locator("#app");

/** Wait for Daddy's palm to be up, then tap his hand. */
async function hitOnce(page: Page): Promise<void> {
  await expect(app(page)).toHaveAttribute("data-phase", "up");
  await page.locator("#hand").click();
}

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

test("loads with a big Play button and no errors", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/?test=1");
  await expect(page).toHaveTitle(/Hit Daddy's Hand/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hit Daddy's Hand!");
  const play = page.getByRole("button", { name: "Play" });
  await expect(play).toBeVisible();
  const box = (await play.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(72);
  expect(errors).toEqual([]);
});

test("Play starts the game and Daddy's hand flips palm up", async ({ page }) => {
  await page.goto("/?test=1");
  await page.getByRole("button", { name: "Play" }).click();
  await expect(app(page)).toHaveAttribute("data-screen", "play");
  await expect(app(page)).toHaveAttribute("data-phase", "up");
  await expect(page.locator(".hand-flip")).toHaveAttribute("data-pose", "up");
  await expect(page.locator("#hand")).toHaveAccessibleName(/palm is up/i);
});

test("tapping while the palm is down is harmless and playful", async ({ page }) => {
  await page.goto("/?test=1&down=4000");
  await page.getByRole("button", { name: "Play" }).click();
  await expect(app(page)).toHaveAttribute("data-phase", "down");
  await page.locator("#hand").click();
  await expect(page.locator("#bubble")).toBeVisible();
  await expect(page.locator("#bubble .zh")).toHaveText("唔中！");
  await expect(page.locator("#dad")).toHaveAttribute("data-mood", "giggle");
  await expect(app(page)).toHaveAttribute("data-hits", "0");
  await expect(app(page)).toHaveAttribute("data-phase", "down");
  await expect(page.locator("#win")).toBeHidden();
});

test("a teasing half-flip is a miss, then the real flip comes", async ({ page }) => {
  await page.goto("/?test=1&fake=1");
  await page.getByRole("button", { name: "Play" }).click();
  await expect(app(page)).toHaveAttribute("data-pose", "half");
  await page.locator("#hand").click();
  await expect(app(page)).toHaveAttribute("data-hits", "0");
  await expect(page.locator("#dad")).toHaveAttribute("data-mood", "giggle");
  await expect(app(page)).toHaveAttribute("data-phase", "up");
});

test("three hits make Daddy more and more dramatic, then she wins", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/?test=1&react=600");
  await page.getByRole("button", { name: "Play" }).click();

  const expected = [
    { mood: "ouch1", zh: "哎吔！" },
    { mood: "ouch2", zh: "哎吔好痛啊！" },
    { mood: "ouch3", zh: "哎吔吔吔！好痛呀！" },
  ];
  for (const [i, step] of expected.entries()) {
    await hitOnce(page);
    await expect(app(page)).toHaveAttribute("data-hits", String(i + 1));
    await expect(page.locator("#dad")).toHaveAttribute("data-mood", step.mood);
    await expect(page.locator("#bubble .zh")).toHaveText(step.zh);
    await expect(page.locator("#hand")).toHaveClass(/hit/);
    await expect(page.locator("#progress .slot.filled")).toHaveCount(i + 1);
  }
  await expect(page.locator("#dad")).toHaveClass(/flop/);

  await expect(page.locator("#win")).toBeVisible();
  await expect(page.getByRole("heading", { name: "You win!" })).toBeVisible();
  await expect(page.locator("#confetti .piece").first()).toBeAttached();
  const again = page.getByRole("button", { name: "Play again" });
  await expect(again).toBeFocused();

  // The Cantonese lines were requested in order (recordings win over speech when present).
  const log = await page.evaluate(() => (window as unknown as { __hdh: { log: { id: string; via: string }[] } }).__hdh.log);
  expect(log.map((l) => l.id)).toEqual(["hit1", "hit2", "hit3", "win"]);
  expect(log.every((l) => l.via === "tts")).toBe(true);

  await again.click();
  await expect(app(page)).toHaveAttribute("data-screen", "play");
  await expect(app(page)).toHaveAttribute("data-hits", "0");
  await expect(page.locator("#win")).toBeHidden();
  await expect(page.locator("#dad")).not.toHaveClass(/flop/);
  await hitOnce(page);
  await expect(app(page)).toHaveAttribute("data-hits", "1");
  expect(errors).toEqual([]);
});

test("keyboard: Space and Enter tap Daddy's hand", async ({ page }) => {
  await page.goto("/?test=1&react=300");
  await page.getByRole("button", { name: "Play" }).click();
  await expect(app(page)).toHaveAttribute("data-phase", "up");
  await page.keyboard.press("Space");
  await expect(app(page)).toHaveAttribute("data-hits", "1");
  await expect(app(page)).toHaveAttribute("data-phase", "up");
  await page.keyboard.press("Enter");
  await expect(app(page)).toHaveAttribute("data-hits", "2");
});

test("reduced motion switches on calm mode and still plays", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?test=1&fake=1&react=300");
  await expect(page.locator("html")).toHaveClass(/calm/);
  await page.getByRole("button", { name: "Play" }).click();
  // No teasing half-flips in calm mode: the very next pose is the real palm-up.
  await expect(app(page)).toHaveAttribute("data-phase", "up");
  expect(await page.locator(".face-palm").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  expect(await page.locator(".hand-flip").evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  await page.locator("#hand").click();
  await expect(app(page)).toHaveAttribute("data-hits", "1");
});

const viewports = [
  { name: "phone 320 portrait", width: 320, height: 568 },
  { name: "phone portrait", width: 390, height: 844 },
  { name: "phone landscape", width: 844, height: 390 },
  { name: "small phone landscape", width: 568, height: 320 },
  { name: "tablet portrait", width: 768, height: 1024 },
  { name: "tablet landscape", width: 1180, height: 820 },
];
for (const vp of viewports) {
  test("fits the screen: " + vp.name, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/?test=1&up=20000&react=20000");
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Play" }).click();
    await expect(app(page)).toHaveAttribute("data-phase", "up");
    expect(await overflow()).toBeLessThanOrEqual(0);
    const box = (await page.locator(".hand-flip").boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(120);
    expect(box.height).toBeGreaterThanOrEqual(150);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
    await page.locator("#hand").click();
    await expect(page.locator("#bubble")).toBeVisible();
    const bubble = (await page.locator("#bubble").boundingBox())!;
    expect(bubble.x + bubble.width).toBeLessThanOrEqual(vp.width + 1);
  });
}
