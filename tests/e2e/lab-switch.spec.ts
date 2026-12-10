import { expect, test } from "@playwright/test";

function helixMatchUrl(extra: Record<string, string> = {}): string {
  const search = new URLSearchParams({
    v2: "1",
    menu: "0",
    mode: "tdm",
    map: "helix-canopy-v2",
    teamSize: "2",
    players: "bot",
    controls: "keyboard",
    skin: "alien-runner",
    sfx: "off",
    ...extra,
  });
  return `?${search.toString()}`;
}

test("lab switch stays invisible by default and marks opted-in matches", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(helixMatchUrl(), { waitUntil: "domcontentloaded" });
  await expect(page.locator("#v2-arena-loading")).toHaveClass(/is-hidden/, { timeout: 30_000 });
  await expect(page.locator("#v2-lab-badge")).toBeHidden();

  await page.goto(helixMatchUrl({ lab: "bots-v2" }), { waitUntil: "domcontentloaded" });
  await expect(page.locator("#v2-arena-loading")).toHaveClass(/is-hidden/, { timeout: 30_000 });
  await expect(page.locator("#v2-lab-badge")).toBeVisible();
  await expect(page.locator("#v2-lab-badge")).toHaveText("LAB · Bots v2");

  // The switch persists through navigation without the URL parameter.
  await page.goto(helixMatchUrl(), { waitUntil: "domcontentloaded" });
  await expect(page.locator("#v2-lab-badge")).toHaveText("LAB · Bots v2");

  await page.goto(helixMatchUrl({ lab: "off" }), { waitUntil: "domcontentloaded" });
  await expect(page.locator("#v2-arena-loading")).toHaveClass(/is-hidden/, { timeout: 30_000 });
  await expect(page.locator("#v2-lab-badge")).toBeHidden();
  expect(errors).toEqual([]);
});
