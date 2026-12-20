# Tareas: Cola de la barra

- [ ] Test (rojo): `describe("Query.orders")` y
      `describe("Mutation.changeOrderStatus")` en
      `tests/unit/graphql-orders.test.ts`, CA-1 a CA-9
- [ ] `pedidos.service.ts`: agregar `listarConFiltros({ mesaId?, estados? })`
- [ ] `order.ts`: implementar `Query.orders` y `Mutation.changeOrderStatus`
- [ ] Confirmar verde: `npm run typecheck` + `npm run test:unit`
- [ ] Confirmar que no rompe REST ni seguridad: `npm test` + `npm run test:seguridad`
- [ ] Archivar spec en `openspec/specs/06-cola-de-la-barra/` y tildar tareas
