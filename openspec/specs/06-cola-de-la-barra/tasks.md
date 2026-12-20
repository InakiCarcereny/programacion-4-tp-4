# Tareas: Cola de la barra

- [x] Test (rojo): `describe("Query.orders")` y
      `describe("Mutation.changeOrderStatus")` en
      `tests/unit/graphql-orders.test.ts`, CA-1 a CA-9
- [x] `pedidos.service.ts`: agregar `listarConFiltros({ mesaId?, estados? })`
- [x] `order.ts`: implementar `Query.orders` y `Mutation.changeOrderStatus`
- [x] Confirmar verde: `npm run typecheck` + `npm run test:unit`
- [x] Confirmar que no rompe REST ni seguridad: `npm test` + `npm run test:seguridad`
- [x] Archivar spec en `openspec/specs/06-cola-de-la-barra/` y tildar tareas
