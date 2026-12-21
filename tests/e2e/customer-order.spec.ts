import { expect, test } from "@playwright/test";
import { resetAndSeed } from "./helpers";

test.describe("E2E cliente - pedido", () => {
  test.beforeEach(async ({ request }) => {
    await resetAndSeed(request);
  });

  test("CA-1/CA-6: crea un pedido y muestra el id recibido", async ({ page }) => {
    await page.goto("/");

    const agregar = page.locator(".btn-agregar").first();
    await expect(agregar).toBeVisible();
    await agregar.click();

    const carrito = page.locator("#carrito .cart-item");
    await expect(carrito).toHaveCount(1);

    await page.locator("#pedido-mesa").fill("1");
    await page.locator("#form-pedido button[type='submit']").click();

    const feedback = page.locator("#pedido-feedback");
    await expect(feedback).toContainText(/Pedido #\d+ recibido/);
    await expect(feedback).toContainText("Te atendemos en la mesa");
    await expect(page.locator("#carrito")).toContainText("El carrito está vacío.");
  });

  test("CA-2: un error al crear el pedido muestra mensaje y conserva el carrito", async ({
    page,
  }) => {
    await page.goto("/");

    await page.locator(".btn-agregar").first().click();
    await expect(page.locator("#carrito .cart-item")).toHaveCount(1);

    await page.route("**/graphql", async (route) => {
      const body = route.request().postDataJSON() as { query?: string };
      const query = body?.query ?? "";
      if (query.includes("createOrder")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: null,
            errors: [
              {
                message: "No se pudo crear el pedido.",
                extensions: { code: "BAD_USER_INPUT" },
              },
            ],
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.locator("#pedido-mesa").fill("1");
    await page.locator("#form-pedido button[type='submit']").click();

    const feedback = page.locator("#pedido-feedback");
    await expect(feedback).toContainText("No pudimos enviar el pedido");
    await expect(feedback).toContainText("No se pudo crear el pedido.");
    await expect(page.locator("#carrito .cart-item")).toHaveCount(1);
  });
});
