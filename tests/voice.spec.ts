import { expect, test, type Page } from "@playwright/test";

type Entry = { id: string; zh: string; via: string };
const log = (page: Page) => page.evaluate(() => (window as unknown as { __hdh: { log: Entry[] } }).__hdh.log);
const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);

/** Record every utterance the page asks speechSynthesis to speak, and which voice/lang it uses. */
async function spyOnSpeech(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __spoken: string[] };
    w.__spoken = [];
    const proto = window.SpeechSynthesis?.prototype;
    if (!proto) return;
    const original = proto.speak;
    proto.speak = function (u: SpeechSynthesisUtterance) {
      w.__spoken.push(u.text + " | " + u.lang + " | " + (u.voice?.name ?? ""));
      try {
        original.call(this, u);
      } catch {
        /* ignore */
      }
    };
  });
}

async function playToWin(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Play" }).click();
  for (let i = 0; i < 3; i++) {
    await expect(page.locator("#app")).toHaveAttribute("data-phase", "up");
    await page.locator("#hand").click();
  }
  await expect(page.locator("#win")).toBeVisible();
}

test("unrecorded lines play the bundled Cantonese clips, preloaded after Play", async ({ page }) => {
  await spyOnSpeech(page);
  const clips: string[] = [];
  page.on("request", (r) => {
    if (/\/voice\/[a-z0-9]+\.mp3$/.test(r.url())) clips.push(r.url().split("/").pop()!);
  });
  await page.goto("/?test=1&react=300");
  await playToWin(page);
  // All 13 clips are fetched once Play is pressed.
  await expect.poll(() => new Set(clips).size).toBe(13);
  await expect.poll(async () => (await log(page)).map((e) => e.via)).toEqual(["clip", "clip", "clip", "clip"]);
  expect(await spoken(page)).toEqual([]);
});

test("the bundled clips are served as audio", async ({ request }) => {
  for (const id of ["hit1", "hit1b", "hit1c", "hit2", "hit2b", "hit2c", "hit3", "hit3b", "hit3c", "miss", "miss2", "miss3", "win"]) {
    const res = await request.get("/voice/" + id + ".mp3");
    expect(res.status(), id).toBe(200);
    expect(res.headers()["content-type"], id).toMatch(/^audio\//);
    expect((await res.body()).length, id).toBeGreaterThan(2000);
  }
});

test("no Cantonese speech voice on the device: still Cantonese clips, and never English", async ({ page }) => {
  await spyOnSpeech(page);
  // Pretend the device only has an English voice.
  await page.addInitScript(() => {
    const fake = [{ name: "Samantha", lang: "en-US", localService: true, default: true, voiceURI: "Samantha" }];
    Object.defineProperty(window.speechSynthesis, "getVoices", { value: () => fake });
  });
  await page.goto("/?test=1&react=300");
  await playToWin(page);
  await expect.poll(async () => (await log(page)).map((e) => e.via)).toEqual(["clip", "clip", "clip", "clip"]);
  expect(await spoken(page)).toEqual([]);
});

test("if a clip cannot load and there is no Cantonese voice, the line is silent (no English fallback)", async ({ page }) => {
  await spyOnSpeech(page);
  await page.route("**/voice/*.mp3", (route) => route.fulfill({ status: 404, body: "" }));
  await page.addInitScript(() => {
    const fake = [{ name: "Samantha", lang: "en-US", localService: true, default: true, voiceURI: "Samantha" }];
    Object.defineProperty(window.speechSynthesis, "getVoices", { value: () => fake });
  });
  await page.goto("/?test=1&react=300");
  await playToWin(page);
  await expect.poll(async () => (await log(page)).map((e) => e.via)).toEqual(["silent", "silent", "silent", "silent"]);
  expect(await spoken(page)).toEqual([]);
  // The caption still tells the grown-up what Daddy says.
});

test("if a clip cannot load but the device has a Cantonese voice, that voice speaks the Chinese text", async ({ page }) => {
  await spyOnSpeech(page);
  await page.route("**/voice/*.mp3", (route) => route.fulfill({ status: 404, body: "" }));
  await page.addInitScript(() => {
    const fake = [
      { name: "Samantha", lang: "en-US", localService: true, default: true, voiceURI: "Samantha" },
      { name: "Sinji", lang: "zh-HK", localService: true, default: false, voiceURI: "Sinji" },
    ];
    Object.defineProperty(window.speechSynthesis, "getVoices", { value: () => fake });
  });
  await page.goto("/?test=1&react=300");
  await playToWin(page);
  await expect.poll(async () => (await log(page)).map((e) => e.via)).toEqual(["tts", "tts", "tts", "tts"]);
  const said = await spoken(page);
  expect(said.length).toBeGreaterThanOrEqual(4);
  for (const s of said) {
    expect(s).toContain("| zh-HK |");
    expect(s).not.toMatch(/Samantha/);
    expect(s).toMatch(/[\u4e00-\u9fff]/);
  }
});
