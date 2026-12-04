import { expect, test } from "@playwright/test";

async function addMovement(page, { type, description, amount }) {
  await page.getByLabel("Tipo").selectOption(type);
  await page.getByLabel("Descripción").fill(description);
  await page.getByLabel("Monto").fill(String(amount));
  await page.getByLabel("Fecha").fill("2026-12-01");
  await page.getByRole("button", { name: "Guardar movimiento" }).click();
  await expect(page.locator("#movement-list")).toContainText(description);
}

test("registro, movimientos, persistencia, deshacer y cierre de sesión", async ({ page }) => {
  const username = `e2e-${Date.now()}`;
  const password = "e2e-password";

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  await page.getByRole("button", { name: "Registrate" }).click();
  await expect(page.getByRole("heading", { name: "Crear cuenta" })).toBeVisible();
  await page.getByLabel("Usuario").fill(username);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Registrarme" }).click();

  await expect(page.locator("#user-label")).toHaveText(`Hola, ${username}`);
  await expect(page.locator("#empty-state")).toBeVisible();
  await addMovement(page, {
    type: "ingreso",
    description: "Sueldo E2E",
    amount: 100_000
  });
  await addMovement(page, {
    type: "gasto",
    description: "Compra E2E",
    amount: 25_000
  });
  await addMovement(page, {
    type: "ahorro",
    description: "Ahorro E2E",
    amount: 10_000
  });

  await expect(page.locator("#income-total")).toContainText("100.000,00");
  await expect(page.locator("#expense-total")).toContainText("25.000,00");
  await expect(page.locator("#savings-total")).toContainText("10.000,00");
  await expect(page.locator("#balance")).toContainText("65.000,00");

  await page.reload();
  await expect(page.locator("#user-label")).toHaveText(`Hola, ${username}`);
  await expect(page.locator("#movement-list")).toContainText("Sueldo E2E");
  await expect(page.locator("#movement-list")).toContainText("Compra E2E");
  await expect(page.locator("#movement-list")).toContainText("Ahorro E2E");

  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(page.locator("#movement-list")).not.toContainText("Ahorro E2E");
  await expect(page.locator("#savings-total")).toContainText("0,00");
  await expect(page.locator("#balance")).toContainText("75.000,00");

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  await page.getByLabel("Usuario").fill(username);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.locator("#user-label")).toHaveText(`Hola, ${username}`);
  await expect(page.locator("#movement-list")).toContainText("Sueldo E2E");
  await expect(page.locator("#balance")).toContainText("75.000,00");
});
