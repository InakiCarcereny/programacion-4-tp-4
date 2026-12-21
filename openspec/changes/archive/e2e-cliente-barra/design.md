# Diseño: pruebas E2E cliente y barra

## Alcance

Playwright corre en el host contra la app en Docker (`docker compose up -d --build`, baseURL por defecto `http://localhost:8080`). No se modifica backend ni UI.

## Estructura

- `playwright.config.ts`: `testDir: tests/e2e`, `baseURL` desde `process.env.APP_PORT` (default 8080), proyecto chromium, timeout por defecto.
- `tests/e2e/helpers.ts`:
  - `gql(request, query, variables?)`: POST `/graphql` con JSON; devuelve el body.
  - `resetAndSeed(request)`: ejecuta `mutation { resetear }` y `mutation { sembrar { pedidos resenas } }`; falla si hay `errors`.
  - `login(request, username, password)`: ejecuta `login` y retorna la cookie de sesión (`origen_session`) para agregar al contexto del browser.
- Specs:
  - `customer-order.spec.ts`: usa la UI real (`index.html`): agrega producto (`.btn-agregar`), completa `#pedido-mesa`, envía `#form-pedido`, afirma mensaje en `#pedido-feedback` y carrito vacío. Para el caso de error intercepta `**/graphql` y responde error solo a `createOrder`.
  - `barista-queue.spec.ts`: login como barista, navega a `/barra.html`, afirma secciones `#barra-pendientes`/`#barra-preparacion` con pedidos sembrados (mesa/ítems/cantidades). Clic en acción (`Preparar`) y verifica actualización. Para error intercepta `changeOrderStatus` y verifica que `#barra-mensaje` muestra error y los pedidos siguen.

## Datos y aislamiento

`resetear` borra pedidos y reseñas; `sembrar` crea 3 pedidos (pendiente/en_preparacion/listo) y 2 reseñas. Esto da estado determinista para ambos flujos. Las mutations de test solo existen con `NODE_ENV=test`.

## Riesgos / notas

- Depende de P1 para `@playwright/test` + script y para que el entorno de prueba exponga `resetear/sembrar` (app en `NODE_ENV=test`).
- Selectores atados a IDs/clases actuales del front (`#pedido-feedback`, `.cart-item`, `#barra-pendientes`, `.barra-pedido`, etc.); si la UI cambia, se actualiza el spec junto con el cambio (no se parchea el test a ciegas).
- No se interpolan valores en queries (variables GraphQL).
