# Propuesta: Cola de la barra (Query.orders / Mutation.changeOrderStatus)

## Qué

Implementar `Query.orders(tableId, status)` para que el staff (barista, mozo,
admin) vea la cola de pedidos, con filtros opcionales por mesa y estado, y
`Mutation.changeOrderStatus(id, status)` para que puedan avanzar el estado de
un pedido.

## Por qué

Es la funcionalidad #6 del TP, la última del alcance de esta persona: cierra
el ciclo completo de un pedido (crear → seguir → gestionar en la barra).

## Alcance

- `Query.orders(tableId, status)`: requiere rol de staff
  (`requireRole(context, "barista", "mozo", "admin")`), pagina con `LIMIT 50`
  según el contrato del equipo.
- `Mutation.changeOrderStatus(id, status)`: requiere el mismo rol de staff,
  reusa `pedidosService.cambiarEstado` (ya existe para el REST, sin cambios),
  solo mapea el enum de GraphQL a los strings en español de la DB.

Fuera de alcance: `Table.orders` (campo del tipo `Table`, no es de esta
persona) y la prueba "sin N+1", que se aborda en una tarea aparte.

## Riesgo

Bajo: `Mutation.changeOrderStatus` no modifica el service REST (reusa
`cambiarEstado` tal cual). `Query.orders` necesita una función nueva de
listado con filtros, igual al patrón ya usado en `catalogo.service.ts`.
