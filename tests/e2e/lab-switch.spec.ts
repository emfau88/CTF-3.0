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

async function endMatchFromOutside(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => {
    window.dispatchEvent(new window.CustomEvent("v2-match-state", {
      detail: {
        phase: "ended",
        result: { kind: "winner", winnerEntryId: "red" },
        scores: [
          { id: "blue", teamId: "blue", score: 7 },
          { id: "red", teamId: "red", score: 10 },
        ],
        stats: [],
      },
    }));
  });
}

test("blind playtest hides the rule set, exports locally and advances the variant", async ({ page }) => {
  const errors: string[] = [];
  const foreignRequests: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith("http://127.0.0.1") && !url.startsWith("blob:") && !url.startsWith("data:")) {
      foreignRequests.push(url);
    }
  });

  await page.goto(helixMatchUrl({ lab: "blind,telemetry" }), { waitUntil: "domcontentloaded" });
  await expect(page.locator("#v2-arena-loading")).toHaveClass(/is-hidden/, { timeout: 30_000 });
  await expect(page.locator("#v2-lab-badge")).toHaveText("LAB · Blindtest · Variante A · Match 1/6 · Telemetry");
  const assignment = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem("core-arena.lab.blind.v1") ?? "null")?.assignment
  );
  expect(["legacy", "v2"]).toContain(assignment?.A);

  await endMatchFromOutside(page);
  await expect(page.locator("#v2-result-overlay")).toBeVisible();
  const panel = page.locator("#v2-playtest-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("Spieltest-Fragebogen · Variante A · Match 1/6");
  await expect(panel).toContainText("Bitte alle vier Fragen beantworten");
  await expect(panel).not.toContainText(/legacy|v2/i);
  await panel.locator('[data-rating="fairness:5"]').click();
  await expect(panel.locator('[data-rating="fairness:5"]')).toHaveAttribute("aria-checked", "true");
  await page.locator("#v2-playtest-comment").fill("E2E");
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#v2-playtest-save").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^core-arena-playtest-.*-variante-A\.json$/);
  await expect(panel.locator(".v2-playtest-status")).toContainText("3 von 4 Fragen offen");
  const { readFile } = await import("node:fs/promises");
  const report = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(report.kind).toBe("core-arena-playtest");
  expect(report.match.botRules).toBe(assignment.A);
  expect(report.match.blind.label).toBe("A");
  expect(report.match.outcome).toBe("loss");
  expect(report.ratings).toEqual({ fairness: 5 });
  expect(report.comment).toBe("E2E");
  expect(report.telemetry?.schemaVersion).toBe(1);

  // Next page load: the second slot of A-B-B-A-B-A.
  await page.goto(helixMatchUrl(), { waitUntil: "domcontentloaded" });
  await expect(page.locator("#v2-arena-loading")).toHaveClass(/is-hidden/, { timeout: 30_000 });
  await expect(page.locator("#v2-lab-badge")).toHaveText("LAB · Blindtest · Variante B · Match 2/6 · Telemetry");

  // Without the telemetry switch there is no questionnaire.
  await page.goto(helixMatchUrl({ lab: "bots-v2" }), { waitUntil: "domcontentloaded" });
  await expect(page.locator("#v2-arena-loading")).toHaveClass(/is-hidden/, { timeout: 30_000 });
  await endMatchFromOutside(page);
  await expect(page.locator("#v2-result-overlay")).toBeVisible();
  await expect(page.locator("#v2-playtest-panel")).toBeHidden();
  expect(await page.evaluate(() => window.localStorage.getItem("core-arena.lab.blind.v1"))).toBeNull();

  expect(foreignRequests).toEqual([]);
  expect(errors).toEqual([]);
});
