# Tareas: Seguir un pedido

- [x] Escribir test (rojo): ampliar `tests/unit/graphql-orders.test.ts` con
      `describe("Query.order")`, CA-1 a CA-4 (mock de
      `pedidosService.obtenerPorId` + loaders falsos)
- [x] `pedidos.service.ts`: agregar `obtenerPorId(id)`
- [x] `product.ts`: exportar `mapearProducto` (sin cambiar su lógica)
- [x] `order.ts`: implementar `Query.order`, `Order.items`, `OrderItem.product`
- [x] Confirmar verde: `npm run typecheck` + `npm run test:unit`
- [x] Confirmar que no rompe REST: `npm test`
- [x] Archivar spec en `openspec/specs/05-seguir-pedido/` y tildar tareas
