import { expect, test } from "@playwright/test";
import { apiCall, DEMO_PASSWORD, login } from "./helpers";

test("the app requires a login", async ({ page }) => {
  await page.goto("/app/fahrzeuge");
  await expect(page).toHaveURL(/\/login\?next=/);
  expect((await page.request.get("/api/v1/vehicles")).status()).toBe(401);
  expect((await page.request.get("/api/v1/licence-checks")).status()).toBe(401);
});

test("demo accounts are read-only, enforced by the API", async ({ page }) => {
  await login(page, "demo.admin@nordlicht.example", DEMO_PASSWORD);
  const res = await apiCall(page, "POST", "/locations", { name: "Direktaufruf" });
  expect(res.status()).toBe(403);
  expect((await res.json()).code).toBe("demo_read_only");
});

test("a driver cannot open fleet administration, licence checks or costs", async ({ page }) => {
  await login(page, "demo.fahrer@nordlicht.example", DEMO_PASSWORD, /\/app\/mein/);
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" }).first();
  await expect(nav.getByRole("link", { name: "Führerscheinkontrolle" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Kosten" })).toHaveCount(0);
  for (const path of ["/licence-checks", "/users", "/costs", "/audit-logs", "/reports/tco", "/dashboard"]) {
    expect((await apiCall(page, "GET", path)).status(), path).toBe(403);
  }
  await page.goto("/app/kontrollen");
  await expect(page.getByText("Kein Zugriff").first()).toBeVisible();
});

test("controlling sees costs but never licence data", async ({ page }) => {
  await login(page, "demo.controlling@nordlicht.example", DEMO_PASSWORD);
  expect((await apiCall(page, "GET", "/costs")).status()).toBe(200);
  expect((await apiCall(page, "GET", "/licence-checks")).status()).toBe(403);
  expect((await apiCall(page, "GET", "/reports/licence-compliance")).status()).toBe(403);
  const drivers = await (await apiCall(page, "GET", "/drivers?per_page=5")).json();
  for (const d of drivers.data) {
    expect(d.licence).toBeUndefined();
    expect(d.email).toBeUndefined();
  }
});

test("tenants are isolated", async ({ page }) => {
  await login(page, "demo.admin@bauer-haustechnik.example", DEMO_PASSWORD);
  const own = await (await apiCall(page, "GET", "/vehicles?per_page=100")).json();
  expect(own.data.every((v: { plate: string }) => v.plate.startsWith("MS-"))).toBe(true);
  // Vehicle 1 belongs to the other company: not found, not forbidden (no existence leak).
  expect((await apiCall(page, "GET", "/vehicles/1")).status()).toBe(404);
});
