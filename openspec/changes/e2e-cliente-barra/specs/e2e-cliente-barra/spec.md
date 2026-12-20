# Pruebas E2E: cliente y barra

## Contexto

Las pruebas corren contra la app levantada (`baseURL` configurable, por defecto `http://localhost:8080`) con la base en estado conocido. Antes de cada caso se ejecutan las mutations `resetear` y `sembrar` por `POST /graphql` (disponibles solo con `NODE_ENV=test`). Los valores viajan como variables GraphQL; no se interpolan datos del usuario en el texto de la operación.

## Criterios de aceptación

- **CA-1** Dado el catálogo cargado y la base sembrada, cuando el cliente agrega un producto, indica una mesa y confirma el pedido, entonces la UI muestra un mensaje con el identificador del pedido creado (`Pedido #<id> recibido`) y el carrito queda vacío.
- **CA-2** Dado un carrito con productos, cuando la operación de creación responde con error GraphQL, entonces la UI muestra el mensaje de error y los productos del carrito se conservan (no se pierde el estado).
- **CA-3** Dado un usuario barista autenticado y la base sembrada (con pedidos pendientes y en preparación), cuando abre la pantalla de la barra, entonces ve la cola con secciones de pendientes y en preparación mostrando mesa, productos y cantidades.
- **CA-4** Dado un pedido pendiente visible en la cola, cuando el barista pulsa "Preparar", entonces el pedido pasa a en preparación y la UI se actualiza (la cola refleja el nuevo estado sin recargar la página manualmente).
- **CA-5** Dado un error al cambiar el estado de un pedido, cuando la mutation falla, entonces la UI muestra el mensaje de error y la cola que ya estaba en pantalla se conserva.
- **CA-6** Dado que las pruebas necesitan aislamiento, cuando inicia cada caso, entonces el estado de pedidos/reseñas queda reseteado y sembrado mediante `resetear`/`sembrar` (sin depender del orden de ejecución).

## Errores

Los errores que la UI muestra provienen de GraphQL (`extensions.code`). Los flujos E2E verifican que el mensaje se expone sin romper la pantalla y sin perder estado:

| Caso | `extensions.code` |
|---|---|
| Dato inválido al crear pedido (mesa/ítems/cantidad) | `BAD_USER_INPUT` |
| Producto o mesa inexistente al crear pedido | `NOT_FOUND` |
| Sesión ausente al operar la barra | `UNAUTHENTICATED` |
| Rol sin permiso al cambiar estado | `FORBIDDEN` |
| Transición/estado inválido al cambiar | `BAD_USER_INPUT` |
| Falla inesperada | `INTERNAL_SERVER_ERROR` (mensaje genérico, sin stack/SQL/ruta) |
