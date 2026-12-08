import { expect, test } from "@playwright/test";
import { login, PNG, STAFF_PASSWORD } from "./helpers";

/**
 * Main journey across four roles:
 * fleet manager adds a vehicle and a new driver and assigns them (waits for the licence check),
 * dispatcher performs the licence check (assignment becomes active),
 * a driver books a pool car, picks it up, returns it and reports a damage with a photo,
 * dispatcher creates a repair order and books the final cost, which shows on the vehicle.
 */
test.skip(!STAFF_PASSWORD, "E2E_STAFF_PASSWORD is not set");

test("vehicle, driver, licence check, pool booking, damage and repair costs", async ({ page }) => {
  const n = String(Date.now()).slice(-4);
  const plate = `HH-E ${n}`;
  const personnelNo = `E2E${n}`;

  // 1. Fleet manager: new vehicle
  await login(page, "admin@nordlicht.example", STAFF_PASSWORD);
  await page.goto("/app/fahrzeuge/neu");
  await page.getByLabel("Kennzeichen").fill(plate);
  await page.getByLabel(/^Hersteller( \*)?$/).fill("VW");
  await page.getByLabel(/^Modell( \*)?$/).fill("Golf Variant");
  await page.getByLabel("km-Stand").fill("1200");
  await page.getByRole("button", { name: "Fahrzeug anlegen" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(plate);
  const vehicleUrl = page.url();

  // 2. New driver (a check before the first handover is opened automatically)
  await page.goto("/app/fahrer/neu");
  await page.getByLabel("Personalnr.").fill(personnelNo);
  await page.getByLabel("Vorname").fill("Testa");
  await page.getByLabel("Nachname").fill(`Prüfling ${n}`);
  await page.getByLabel("Ausgestellt am").fill("2019-05-02");
  await page.getByRole("button", { name: "Fahrer anlegen" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(`Testa Prüfling ${n}`);
  await expect(page.getByText("keine gültige Führerscheinkontrolle")).toBeVisible();
  const driverUrl = page.url();

  // 3. Assign: stays pending until the check is done
  await page.goto(vehicleUrl);
  await page.getByRole("button", { name: "Fahrer zuordnen" }).click();
  await page.getByRole("dialog").getByLabel("Fahrer/in").selectOption({ label: `Prüfling ${n}, Testa (${personnelNo})` });
  await page.getByRole("dialog").getByRole("button", { name: "Fahrer zuordnen" }).click();
  await expect(page.getByText("Sie wird aktiv, sobald die Führerscheinkontrolle erfolgt ist")).toBeVisible();

  // 4. Dispatcher performs the licence check
  await login(page, "disponent@nordlicht.example", STAFF_PASSWORD);
  await page.goto(driverUrl);
  await page.getByRole("link", { name: "Nächste Kontrolle" }).click();
  await page.getByLabel("Original-Führerschein wurde vorgelegt und eingesehen").check();
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Kontrolle gespeichert")).toBeVisible();
  await page.goto(vehicleUrl);
  await expect(page.getByText(`Testa Prüfling ${n}`)).toBeVisible();
  await expect(page.getByText("Aktiv", { exact: true }).last()).toBeVisible();

  // 5. Driver books a pool vehicle, picks it up and returns it
  await login(page, "fahrer@nordlicht.example", STAFF_PASSWORD, /\/app\/mein/);
  await page.goto("/app/pool");
  const card = page.locator('[data-testid^="pool-"]').filter({ has: page.getByRole("button", { name: /^Buchen/, disabled: false }) }).first();
  const poolPlate = (await card.locator("p").first().innerText()).trim();
  await card.getByRole("button", { name: /^Buchen/ }).click();
  await page.getByRole("dialog").getByLabel("Zweck").fill("Kundentermin E2E");
  await page.getByRole("dialog").getByRole("button", { name: "Buchen" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(poolPlate);
  await expect(page.getByText("Bestätigt").first()).toBeVisible();

  const startKm = Number(await page.getByLabel("km").inputValue());
  await page.getByRole("button", { name: "Abholen" }).last().click();
  await expect(page.getByText("Abholung erfasst")).toBeVisible();
  await page.getByLabel("km").fill(String(startKm + 87));
  await page.getByLabel("Tankfüllung (Achtel)").selectOption("6");
  await page.getByRole("button", { name: "Zurückgeben" }).last().click();
  await expect(page.getByText("Rückgabe erfasst")).toBeVisible();
  await expect(page.getByText("87 km")).toBeVisible();

  // 6. Driver reports a damage with a photo
  await page.goto("/app/schaeden/neu");
  const vehicleSelect = page.getByLabel(/^Fahrzeug( \*)?$/);
  await expect(vehicleSelect.locator("option", { hasText: poolPlate })).toBeAttached();
  await vehicleSelect.selectOption((await vehicleSelect.locator("option", { hasText: poolPlate }).getAttribute("value"))!);
  await page.getByLabel("Beschreibung").fill("Kratzer an der Heckklappe beim Ausladen, E2E-Test.");
  await page.getByLabel("Mittel").check();
  await page.getByLabel(/Fotos/).setInputFiles({ name: "schaden.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Schaden melden" }).click();
  await expect(page.getByText("Schaden gemeldet")).toBeVisible();
  await expect(page.getByRole("img", { name: "Fotos (max. 6, je 5 MB) 1" })).toBeVisible();
  const damageUrl = page.url();

  // 7. Dispatcher: repair order with cost, booked to the vehicle
  await login(page, "disponent@nordlicht.example", STAFF_PASSWORD);
  await page.goto(damageUrl);
  await page.getByRole("button", { name: "In Prüfung" }).click();
  await page.getByRole("button", { name: "Werkstattauftrag anlegen" }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Werkstatt" }).fill("Autohaus E2E");
  await page.getByRole("dialog").getByLabel("Kostenschätzung (€)").fill("400");
  await page.getByRole("dialog").getByRole("button", { name: "Anlegen" }).click();
  await expect(page.getByText("Autohaus E2E")).toBeVisible();
  await page.getByLabel("Endkosten (€)").fill("456,78");
  await page.getByRole("button", { name: "Auftrag abschließen" }).click();
  await expect(page.getByText("Auftrag abgeschlossen")).toBeVisible();

  await page.getByRole("link", { name: poolPlate }).click();
  await page.getByRole("tab", { name: "Kosten" }).click();
  await expect(page.getByText("456,78 €").first()).toBeVisible();
});
