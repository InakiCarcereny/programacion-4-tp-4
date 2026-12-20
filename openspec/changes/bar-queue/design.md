# Diseño: cola de la barra (backend)

## Módulo de estados (`src/graphql/validation/order-status-validation.ts`)

Funciones puras: `toDbStatus` / `toGraphQLStatus` (con `abierto` → PENDING),
`isValidTransition`, `assertTransition` (lanza `BAD_USER_INPUT`) y el esquema
Zod `changeOrderStatusInput` (id entero positivo + estado del enum).

## Resolvers (`src/graphql/resolvers/bar.ts`)

- `Mutation.changeOrderStatus`: `requireRole(barista, admin)` → Zod → lee el
  pedido (`NOT_FOUND`) → valida la transición → `UPDATE` condicionado al estado
  leído (CA-9) → devuelve el pedido.
- `Table.orders`: `requireRole(barista, mozo, admin)` → loader
  `ordersByTableId` (sin consultar dentro de un bucle) → filtra por estado →
  más nuevos primero, máximo 50.

## Servicios (`pedidos.service.ts`, solo se agregan funciones)

- `buscarPorId(id)`.
- `cambiarEstadoSi(id, desde, hacia)`: `UPDATE ... WHERE id = $2 AND estado =
  ANY($3) RETURNING *`. Si no devuelve fila, otro cambio llegó primero.

## Contrato con la persona 2

El valor padre de `Order` es la fila de `pedidos` más un campo `status` ya
mapeado al enum. Los resolvers de `Order` (items, table, total, createdAt) leen
de esa fila. Mis resolvers devuelven siempre ese formato. La query
`orders(status)` queda en `order.ts` (persona 2).

## Riesgos de seguridad

- Autorización por campo (falla 30): el rol se controla dentro de
  `Table.orders`, no solo en la query raíz.
- Saltos de estado: la transición se valida en el servidor.
- Condición de carrera: el `UPDATE` condicionado evita pisar un cambio ajeno.
- Mensajes (fallas 22 y 31): fijos, sin reflejar la entrada.
