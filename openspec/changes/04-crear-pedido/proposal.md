# Propuesta: Crear pedido

Funcionalidad #4 del TP: `Mutation.createOrder`.

## Contexto

`createOrder(input: NewOrderInput!)` reemplaza a `POST /api/pedidos`.
`NewOrderInput { tableId, items }` no tiene campo `cliente` (la versión
REST sí lo tenía) — ahora los pedidos son anónimos, atados solo a una
mesa (o `null`, para retirar en la barra).

## Fuera de alcance

- Los resolvers de campo `Order.items` / `OrderItem.*` (van en el
  próximo spec, "seguir un pedido" — #5). Hasta entonces, `items`
  devuelve `[]` aunque se consulte.
- `Query.orders` / `Mutation.changeOrderStatus` (spec #6, "cola de la
  barra").
- El `pedidos.service.crear()` viejo (REST) no se toca — la batería
  funcional (`tests/pedidos.test.ts`) tiene que seguir en verde.
