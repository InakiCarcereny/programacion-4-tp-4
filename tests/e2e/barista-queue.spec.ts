import { expect, test } from "@playwright/test";
import { loginAs, resetAndSeed, USERS } from "./helpers";

test.describe("E2E barista - cola de la barra", () => {
  test.beforeEach(async ({ request }) => {
    await resetAndSeed(request);
  });

  test("CA-3/CA-4/CA-6: barista ve la cola y avanza un pedido", async ({
    page,
    request,
    context,
    baseURL,
  }) => {
    await loginAs(request, context, baseURL!, USERS.barista.username, USERS.barista.password);

    await page.goto("/barra.html");

    const pendientes = page.locator("#barra-pendientes .barra-pedido");
    const enPreparacion = page.locator("#barra-preparacion .barra-pedido");

    await expect(pendientes).toHaveCount(1);
    await expect(enPreparacion).toHaveCount(1);

    await expect(pendientes.first()).toContainText(/Mesa \d+/);
    await expect(pendientes.first().locator(".barra-items li").first()).toContainText(/\d+ × /);

    await expect(page.locator("#barra-contador-pendientes")).toHaveText("(1)");
    await expect(page.locator("#barra-contador-preparacion")).toHaveText("(1)");

    await pendientes.first().getByRole("button", { name: "Preparar" }).click();

    await expect(page.locator("#barra-contador-pendientes")).toHaveText("(0)");
    await expect(page.locator("#barra-contador-preparacion")).toHaveText("(2)");
    await expect(page.locator("#barra-mensaje")).toBeEmpty();
  });

  test("CA-5: error al cambiar estado muestra mensaje y conserva la cola", async ({
    page,
    request,
    context,
    baseURL,
  }) => {
    await loginAs(request, context, baseURL!, USERS.barista.username, USERS.barista.password);

    await page.goto("/barra.html");
    await expect(page.locator("#barra-pendientes .barra-pedido")).toHaveCount(1);

    await page.route("**/graphql", async (route) => {
      const body = route.request().postDataJSON() as { query?: string };
      const query = body?.query ?? "";
      if (query.includes("changeOrderStatus") || query.includes("CambiarEstado")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: null,
            errors: [
              {
                message: "No se pudo cambiar el estado.",
                extensions: { code: "BAD_USER_INPUT" },
              },
            ],
          }),
        });
        return;
      }
      await route.continue();
    });

    await page
      .locator("#barra-pendientes .barra-pedido")
      .first()
      .getByRole("button", { name: "Preparar" })
      .click();

    await expect(page.locator("#barra-mensaje")).toContainText("No se pudo cambiar el estado.");
    await expect(page.locator("#barra-pendientes .barra-pedido")).toHaveCount(1);
    await expect(page.locator("#barra-preparacion .barra-pedido")).toHaveCount(1);
  });
});
