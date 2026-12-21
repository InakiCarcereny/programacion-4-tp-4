# REST vs GraphQL — qué ganamos y qué perdimos

## La pantalla de pedidos, medida con DevTools

Recorrido medido (cargar menú + crear un pedido de 3 productos + seguirlo),
con Chrome DevTools → Network contra `localhost`:

| Paso | REST (TP4) | GraphQL (hoy) |
|---|---|---|
| Cargar el menú | 1 petición que trae el objeto completo de cada producto | **1 operación**, 56 ms |
| Crear el pedido | 1 POST | **1 operación**, 98 ms |
| Ver/seguir el pedido | **5 peticiones**: 1 por el pedido + 1 por cada producto + 1 por la mesa | **1 operación**, 20 ms |

Antes, mostrar un pedido exigía una llamada por el pedido, otra por cada
producto y otra por la mesa — con la señal del celular, segundos de espera
(es exactamente el problema que motivó la migración). Ahora cada pantalla
pide **solo los campos que necesita, en una sola operación**, a través del
cliente único `src/public/js/graphql.js` (`consultar(operacion, variables)`).

> La sección de reseñas completó su migración al integrarse la rama de
> reseñas: dejó de llamar a `/api/comentarios` y usa la operación `reviews`.

## Lo que ganamos

- Una operación por pantalla, con los campos justos (el menú no pide
  `coffeeGrams`; la lista de pedidos no pide ítems).
- Un único endpoint `POST /graphql` con contrato tipado de punta a punta:
  `schema.graphql` → `generated.ts` (`pnpm run codegen`).
- Errores estructurados con `extensions.code` y mensajes en castellano.
- Sin N+1: DataLoader batchea productos, ítems y mesas (hay test que cuenta
  las consultas SQL para demostrarlo).
- La pantalla nueva de la barra **no necesitó endpoint nuevo**: reusa
  `orders(status)` que ya existía en el esquema.

## Lo que perdimos (y cómo lo compensamos)

- **Caché HTTP**: REST cacheaba por URL; `POST /graphql` no. Compensación:
  las operaciones piden lo mínimo y la pantalla de la barra refresca cada
  10 segundos en lugar de depender de caché.
- **Códigos de estado**: en GraphQL el HTTP es casi siempre 200; el código
  real viaja en `extensions.code` (BAD_USER_INPUT, NOT_FOUND,
  UNAUTHENTICATED, FORBIDDEN, TOO_MANY_REQUESTS).
- **Subida de archivos**: se mantiene en REST (`POST /api/admin/imagenes`)
  porque GraphQL no aporta nada y sí suma riesgos.
- **Simplicidad de debugging**: un `curl` REST era más directo que una
  operación GraphQL; lo compensan las operaciones con nombre, que hacen
  los logs legibles.