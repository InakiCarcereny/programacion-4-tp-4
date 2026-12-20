# Propuesta: Seguir un pedido (Query.order)

## Qué

Implementar `Query.order(id: ID!): Order` para que un cliente pueda consultar
el estado y el detalle de un pedido ya creado, incluyendo la mesa, el estado
actual y los ítems con su producto y subtotal.

## Por qué

Es la funcionalidad #5 del TP: permite "seguir" un pedido después de creado
(funcionalidad #4). Sin esta query, un pedido creado con `createOrder` no se
puede consultar: `Order.items` quedó como placeholder (`[]`) justamente
porque esta resolución se dejó para esta spec.

## Alcance

- `Query.order(id)`: resolver público (sin auth, según
  `docs/graphql-CONTRATOS.md`), devuelve `null` si el pedido no existe.
- `Order.items`: resuelto vía `context.loaders.itemsByOrderId` (ya existe,
  sin cambios).
- `OrderItem.product`: resuelto vía `context.loaders.productsById` (ya
  existe, sin cambios), reusando el mapeo de `product.ts`.
- `OrderItem.subtotal`: calculado como `cantidad * precio_unitario` de la
  fila de `pedido_items`.

Fuera de alcance (quedan para la funcionalidad #6): `Query.orders`,
`Mutation.changeOrderStatus`.

## Riesgo

Bajo: no se toca el service REST (`obtenerConItems` sigue intacto para
`GET /api/pedidos/:id`), se agrega una función nueva (`obtenerPorId`) solo
para GraphQL.
