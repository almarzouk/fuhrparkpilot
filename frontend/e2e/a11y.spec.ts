import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { DEMO_PASSWORD, login } from "./helpers";

async function check(page: Page) {
  await page.waitForLoadState("networkidle");
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
}

for (const path of ["/", "/login", "/impressum", "/datenschutz", "/barrierefreiheit"]) {
  test(`no serious WCAG 2.1 AA violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await check(page);
  });
}

test("no serious WCAG violations in the fleet area", async ({ page }) => {
  await login(page, "demo.admin@nordlicht.example", DEMO_PASSWORD);
  for (const path of ["/app", "/app/fahrzeuge", "/app/fahrzeuge/1", "/app/fahrer", "/app/kontrollen", "/app/pool", "/app/schaeden", "/app/berichte"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check(page);
  }
});

test("no serious WCAG violations in the driver area", async ({ page }) => {
  await login(page, "demo.fahrer@nordlicht.example", DEMO_PASSWORD, /\/app\/mein/);
  for (const path of ["/app/mein", "/app/schaeden/neu", "/app/buchungen"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check(page);
  }
});
