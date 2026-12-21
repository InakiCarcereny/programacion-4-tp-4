# Diseño: Seguir un pedido (Query.order)

## Criterios de aceptación

**CA-1**: Dado un pedido existente con mesa asignada y 2 ítems, cuando se
consulta `order(id)`, entonces devuelve el pedido con `status` mapeado,
`table.number` resuelto, y `items` con `product` resuelto y
`subtotal = cantidad * precioUnitario` por cada ítem.

**CA-2**: Dado un pedido sin mesa (`mesa_id: null`), cuando se consulta
`order(id)`, entonces `table` es `null`.

**CA-3**: Dado un `id` que no corresponde a ningún pedido, cuando se consulta
`order(id)`, entonces devuelve `null` (no es un error).

**CA-4**: Dado un `id` inválido (no numérico o no positivo), cuando se
consulta `order(id)`, entonces devuelve `BAD_USER_INPUT` y no se consulta la
base de datos.

**CA-5**: Dado un pedido existente, cuando se consulta `order(id)` sin estar
autenticado, entonces la consulta funciona igual (la query es pública, sin
`requireAuth`/`requireRole`).

## Fragmento SDL (ya existe, sin cambios)

```graphql
type Query {
  order(id: ID!): Order
}

type Order {
  id: ID!
  table: Table
  status: OrderStatus!
  items: [OrderItem!]!
  total: Int!
  createdAt: String!
}

type OrderItem {
  product: Product!
  quantity: Int!
  subtotal: Int!
}
```

## Arquitectura

- Nueva función en `pedidos.service.ts`: `obtenerPorId(id: number): Promise<Pedido | null>`
  — consulta simple `SELECT * FROM pedidos WHERE id = $1`, sin joins (los
  ítems se resuelven después vía loader). No se toca `obtenerConItems` (sigue
  siendo usada por el REST).
- `Query.order` en `order.ts`:
  1. Valida `id` con `idPositivo` → `BAD_USER_INPUT`.
  2. Llama a `pedidosService.obtenerPorId(id)`.
  3. Si es `null`, devuelve `null`.
  4. Si existe, devuelve el objeto base vía `mapearPedidoBase` (la misma
     función que ya usa `createOrder`), que deja `table: null` e `items: []`
     como placeholders para que los resuelvan los field resolvers.
- `Order.items` (nuevo field resolver): toma el `id` del padre, llama a
  `context.loaders.itemsByOrderId.load(Number(parent.id))`, y mapea cada fila
  a un objeto placeholder `{ productoId, quantity: cantidad, subtotal: cantidad * precioUnitario }`
  (mismo patrón que `Order.table`: variable tipada, no literal, para no
  romper el excess-property check).
- `OrderItem.product` (nuevo field resolver): toma el `productoId` del padre,
  llama a `context.loaders.productsById.load(productoId)`, y mapea el
  `Producto` de la DB a `Product` de GraphQL reusando `mapearProducto` (se
  exporta desde `product.ts` para no duplicar la lógica de
  `TIPO_DB_A_GRAPHQL`/`variedad`→`Variety`).
- Nada de auth: `Query.order` no llama `requireAuth`/`requireRole` (es
  pública según el contrato).

## Casos de error

| Caso                           | Código               |
| ------------------------------ | -------------------- |
| `id` no positivo / no numérico | `BAD_USER_INPUT`     |
| Pedido no encontrado           | (no es error) `null` |
