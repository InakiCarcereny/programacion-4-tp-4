# Contratos de la API GraphQL (para todo el equipo)

## Cómo se programa un resolver

1. Validar la entrada con `validar()` de `src/graphql/validation.ts` → lanza `BAD_USER_INPUT` con mensaje legible si falla.
2. Controlar el rol → `requireAuth(context)` / `requireRole(context, ...roles)`.
3. Llamar a `services/` envolviendo en try/catch → `throw toGraphQLError(error)`.
4. Relaciones por DataLoaders de `context.loaders` (`productsById`, `itemsByOrderId`, `tablesById`, `ordersByTableId`). Nunca consultar la base dentro de un loop.
5. Códigos de error: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED, FORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR. Mensajes en castellano.

## Decisiones tomadas (no reabrir sin acuerdo del grupo)

1. **Paginación (falla 28):** toda lista aplica `LIMIT 50` en SQL (`products`, `orders`, `reviews`). Tope fijo por ahora; si se agrega un argumento `limit`, se clampea a 50.
2. **Estados (enum EstadoPedido):** en la base se guardan en minúscula: `pendiente`, `en_preparacion`, `listo`, `entregado`, `cancelado`. `crearPedido` crea siempre `pendiente`. Las filas viejas con `abierto` se leen como PENDIENTE (alias legacy). Transiciones válidas: `pendiente→en_preparacion→listo→entregado` y `pendiente→cancelado`; cualquier otra → BAD_USER_INPUT.
3. **Autorización por campo (falla 30):** `pedido(id)` es público; `Order.mesa` es público (id/numero); pero `Table.orders` y la query `orders(...)` exigen personal: `requireRole(context, "barista", "mozo", "admin")`.
4. **Mesas:** la relación vive en `mesas` (1..10) y `pedidos.mesa_id`. `pedidos.mesa` (texto) es legado del TP4 y GraphQL no lo usa.
5. **Entorno de test:** con `NODE_ENV=test` existen `resetear` y `sembrar` (borran pedidos/comentarios y siembran 3 pedidos en `pendiente`/`en_preparacion`/`listo` + 2 reseñas). No están en el esquema de producción.
6. **Resolvers:** cada persona edita SOLO su archivo en `src/graphql/resolvers/` (`product.ts`, `order.ts` = P2; `auth.ts`, `user.ts`, `admin.ts`, `report.ts` = P3; `review.ts`, `bar.ts` = P4). El `index.ts` ya cablea todos — no se toca.

## Commits

`spec: <funcionalidad>` → `test: <funcionalidad> (red)` → `feat: <funcionalidad> (green)` → `refactor:` si hace falta. Trailer del agente en los asistidos.