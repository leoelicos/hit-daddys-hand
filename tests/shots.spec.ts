import { test } from "@playwright/test";

// Not a real test: saves screenshots when SHOTS_DIR is set.  SHOTS_DIR=/some/dir npx playwright test shots
const dir = process.env.SHOTS_DIR;

test.skip(!dir, "set SHOTS_DIR to save screenshots");

test("screenshots", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto("/?test=1&react=60000&up=60000");
  await page.waitForTimeout(400);
  await page.screenshot({ path: dir + "/01-start-screen.png" });
  await page.getByRole("button", { name: "Play" }).click();
  await page.waitForSelector('#app[data-phase="up"]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: dir + "/02-palm-up.png" });
  const shots = [["03-hit-1-aiya", 1], ["04-hit-2-hou-tung-aa", 2], ["05-hit-3-dramatic", 3]] as const;
  for (const [name, n] of shots) {
    if (n > 1) await page.goto("/?test=1&react=60000&up=60000"), await page.getByRole("button", { name: "Play" }).click(), await page.waitForSelector('#app[data-phase="up"]');
    for (let i = 1; i < n; i++) {
      // Fast-forward earlier hits through the test hook so the shot shows hit n.
      await page.evaluate(() => (window as unknown as { __hdh: { game: { tap(): void } } }).__hdh.game.tap());
      await page.waitForTimeout(100);
    }
    await page.locator("#hand").click();
    await page.waitForTimeout(n === 3 ? 1800 : 700);
    await page.screenshot({ path: dir + "/" + name + ".png" });
  }
  await page.goto("/?test=1&react=300");
  await page.getByRole("button", { name: "Play" }).click();
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector('#app[data-phase="up"]');
    await page.locator("#hand").click();
  }
  await page.waitForSelector("#win:not([hidden])");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: dir + "/06-you-win.png" });
  await ctx.close();
});
