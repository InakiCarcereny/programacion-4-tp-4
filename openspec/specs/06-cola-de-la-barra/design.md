# Diseño: Cola de la barra (Query.orders / Mutation.changeOrderStatus)

## Criterios de aceptación

### Query.orders

**CA-1**: Dado un usuario con rol `barista`, cuando consulta `orders()` sin
filtros, entonces devuelve hasta 50 pedidos mapeados, ordenados del más
reciente al más antiguo.

**CA-2**: Dado un filtro `status: PENDING`, cuando consulta `orders(status: PENDING)`,
entonces solo trae pedidos en estado `pendiente` o `abierto` (legado).

**CA-3**: Dado un filtro `tableId`, cuando consulta `orders(tableId: 4)`,
entonces solo trae pedidos de esa mesa.

**CA-4**: Dado un usuario sin sesión, cuando consulta `orders()`, entonces
devuelve `UNAUTHENTICATED` y no se consulta el service.

**CA-5**: Dado un usuario autenticado sin rol de staff (por ejemplo
`cliente`), cuando consulta `orders()`, entonces devuelve `FORBIDDEN` y no se
consulta el service.

### Mutation.changeOrderStatus

**CA-6**: Dado un `barista` y un pedido existente, cuando ejecuta
`changeOrderStatus(id, IN_PREPARATION)`, entonces el pedido se actualiza y se
devuelve mapeado con el nuevo `status`.

**CA-7**: Dado un `id` que no corresponde a ningún pedido, cuando ejecuta
`changeOrderStatus`, entonces devuelve `NOT_FOUND`.

**CA-8**: Dado un `id` inválido (no positivo), cuando ejecuta
`changeOrderStatus`, entonces devuelve `BAD_USER_INPUT` y no se consulta el
service.

**CA-9**: Dado un usuario sin rol de staff, cuando ejecuta
`changeOrderStatus`, entonces devuelve `FORBIDDEN` y no se consulta el
service.

## Fragmento SDL (ya existe, sin cambios)

```graphql
type Query {
  orders(tableId: Int, status: OrderStatus): [Order!]!
}

type Mutation {
  changeOrderStatus(id: ID!, status: OrderStatus!): Order!
}
```

## Arquitectura

- `pedidos.service.ts`: nueva función `listarConFiltros({ mesaId?, estados? })`
  — construye el `WHERE` dinámicamente (mismo patrón que
  `catalogoService.listar`), con `estado = ANY($n::text[])` para aceptar
  varios valores de DB por un mismo `OrderStatus` (ej. `PENDING` →
  `['pendiente', 'abierto']`), y `ORDER BY creado_en DESC LIMIT 50`. No se
  toca `listar` (REST, filtra por `mesa` TEXT legado).
- `order.ts`:
  - `Query.orders`: valida `{ tableId, status }` con Zod → `BAD_USER_INPUT`;
    `requireRole(context, "barista", "mozo", "admin")`; mapea `status` (si
    vino) a la lista de valores DB equivalentes; llama
    `listarConFiltros`; mapea cada fila con `mapearPedidoBase` (ya existe).
  - `Mutation.changeOrderStatus`: valida `id` con `idPositivo` →
    `BAD_USER_INPUT`; `requireRole(...)`; mapea el `OrderStatus` de GraphQL a
    un único string de DB (mapa inverso de `ESTADO_DB_A_GRAPHQL`); llama
    `pedidosService.cambiarEstado(id, estadoDb)`; si devuelve `null` →
    `notFound()`; si existe, devuelve mapeado con `mapearPedidoBase`.
- No se toca `cambiarEstado` ni `listar` (REST intactos).

## Casos de error

| Caso                                      | Código            |
| ----------------------------------------- | ----------------- |
| Sin sesión                                | `UNAUTHENTICATED` |
| Sin rol de staff                          | `FORBIDDEN`       |
| `id` inválido en `changeOrderStatus`      | `BAD_USER_INPUT`  |
| Pedido inexistente en `changeOrderStatus` | `NOT_FOUND`       |
