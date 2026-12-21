# Propuesta: cola de la barra (backend)

## Por qué

Funcionalidad 6 del TP final. La barista tiene que avanzar el estado de los
pedidos y el personal tiene que ver los pedidos de una mesa. Hoy
`pedidos.service.cambiarEstado` acepta cualquier texto, sin validar la
transición ni quién la pide.

## Qué cambia

- Mutation `changeOrderStatus(id, status)`: solo BARISTA y ADMIN.
- Transiciones válidas: PENDING → IN_PREPARATION → READY → DELIVERED, y
  CANCELLED únicamente desde PENDING. Cualquier otra → `BAD_USER_INPUT`.
- Campo `Table.orders(status)`: solo personal (BARISTA, MOZO, ADMIN), con filtro
  opcional por estado (falla 30: autorización por campo).
- Mapeo entre el enum de GraphQL (`PENDING`) y la base (`pendiente`), con el
  estado legado `abierto` leído como PENDING.

## Fuera de alcance

- Las queries `orders` y `order` y los campos de `Order` (persona 2).
- La pantalla de la barra (cambio `bar-screen`).
- Crear pedidos (persona 2).

## Referencias

Funcionalidad 6 del TP. Falla 30. Decisiones 2 y 3 de `docs/graphql-CONTRATOS.md`.
