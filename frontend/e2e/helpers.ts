import { expect, type Page } from "@playwright/test";
import { DEMO_PASSWORD } from "../src/lib/demo";

export { DEMO_PASSWORD };
/** Writable accounts use the seed password from the environment (never committed). */
export const STAFF_PASSWORD = process.env.E2E_STAFF_PASSWORD ?? "";

export async function login(page: Page, email: string, password: string, home: RegExp = /\/app/) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(home);
  await expect(page.getByRole("navigation", { name: "Hauptnavigation" }).first()).toBeAttached();
}

/** Direct API call from the signed-in browser session, with the CSRF header Laravel expects. */
export async function apiCall(page: Page, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, data?: unknown) {
  const cookies = await page.context().cookies();
  const xsrf = cookies.find((c) => c.name === "XSRF-TOKEN")?.value;
  return page.request.fetch(`/api/v1${path}`, {
    method,
    data,
    headers: {
      Accept: "application/json",
      Referer: "http://localhost:3860/",
      ...(xsrf ? { "X-XSRF-TOKEN": decodeURIComponent(xsrf) } : {}),
    },
  });
}

/** 1×1 PNG, enough for the API's MIME sniffing. */
export const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
