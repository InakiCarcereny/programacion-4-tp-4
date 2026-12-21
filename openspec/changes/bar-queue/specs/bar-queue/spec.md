# Cola de la barra

## SDL (ya existe en `schema.graphql`, no se modifica)

```graphql
enum OrderStatus { PENDING IN_PREPARATION READY DELIVERED CANCELLED }

type Table { id: ID! number: Int! orders(status: OrderStatus): [Order!]! }

type Mutation { changeOrderStatus(id: ID!, status: OrderStatus!): Order! }
```

## Criterios de aceptación

- **CA-1** Dado el estado actual de un pedido, cuando se pide pasar a su estado
  siguiente (PENDING→IN_PREPARATION→READY→DELIVERED) o cancelar desde PENDING,
  entonces la transición es válida.
- **CA-2** Dado un pedido, cuando se pide cualquier otra transición (saltear un
  paso, retroceder, repetir el estado, salir de DELIVERED o CANCELLED, cancelar
  desde IN_PREPARATION o READY), entonces falla con `BAD_USER_INPUT` y el pedido
  no cambia.
- **CA-3** Dado que no hay sesión, cuando se ejecuta `changeOrderStatus`,
  entonces falla con `UNAUTHENTICATED`.
- **CA-4** Dado un usuario con rol cliente o mozo, cuando ejecuta
  `changeOrderStatus`, entonces falla con `FORBIDDEN` y el pedido no cambia.
- **CA-5** Dado un usuario barista o admin, cuando pide una transición válida,
  entonces el pedido queda en el estado nuevo en la base y la respuesta lo
  informa.
- **CA-6** Dado un id que no existe, cuando se ejecuta `changeOrderStatus`,
  entonces falla con `NOT_FOUND`.
- **CA-7** Dado un id que no es un entero positivo, cuando se ejecuta
  `changeOrderStatus`, entonces falla con `BAD_USER_INPUT`.
- **CA-8** Dado un pedido guardado con el estado legado `abierto`, cuando se lo
  lee o se lo avanza, entonces se trata como PENDING.
- **CA-9** Dados dos cambios sobre el mismo pedido desde el mismo estado, cuando
  el segundo llega después del primero, entonces el segundo falla con
  `BAD_USER_INPUT` y no pisa el cambio anterior.
- **CA-10** Dada una mesa con pedidos en distintos estados, cuando el personal
  consulta `Table.orders(status)`, entonces recibe solo los de ese estado (o
  todos si no se indica), los más nuevos primero y como máximo 50.
- **CA-11** Dado un usuario anónimo, cuando consulta `Table.orders`, entonces
  falla con `UNAUTHENTICATED`; con rol cliente, `FORBIDDEN` (falla 30).
- **CA-12** Dado un error de validación o de permisos, cuando se devuelve el
  mensaje, entonces no incluye lo que mandó el usuario.

## Errores

| Caso | `extensions.code` |
|---|---|
| Sin sesión | `UNAUTHENTICATED` |
| Rol insuficiente | `FORBIDDEN` |
| Pedido inexistente | `NOT_FOUND` |
| Id inválido, transición inválida, estado desactualizado | `BAD_USER_INPUT` |
| Falla inesperada | `INTERNAL_SERVER_ERROR` (mensaje genérico) |
