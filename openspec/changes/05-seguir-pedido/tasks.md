# Tareas: Seguir un pedido

- [ ] Escribir test (rojo): ampliar `tests/unit/graphql-orders.test.ts` con
      `describe("Query.order")`, CA-1 a CA-4 (mock de
      `pedidosService.obtenerPorId` + loaders falsos)
- [ ] `pedidos.service.ts`: agregar `obtenerPorId(id)`
- [ ] `product.ts`: exportar `mapearProducto` (sin cambiar su lógica)
- [ ] `order.ts`: implementar `Query.order`, `Order.items`, `OrderItem.product`
- [ ] Confirmar verde: `npm run typecheck` + `npm run test:unit`
- [ ] Confirmar que no rompe REST: `npm test`
- [ ] Archivar spec en `openspec/specs/05-seguir-pedido/` y tildar tareas
