# SEGURIDAD-GRAPHQL — Fallas propias de GraphQL (25 a 32)

El formato de cada falla: qué es, cómo se observó en localhost, cómo se
corrigió, qué test la cubre y qué cambiaríamos en un proyecto real.

## Falla 25 — Introspección abierta en producción

- **Qué es:** cualquiera puede descargar el esquema completo (`__schema`),
  incluidas las operaciones de administración, y usarlo de mapa del ataque.
- **Cómo se observó:** contra `POST /graphql` con `NODE_ENV=production`, la
  query `__schema { queryType { name } }` devolvía el esquema entero.
- **Corrección:** `introspection: false` cuando `NODE_ENV=production`, sin
  Playground ni Sandbox (`src/graphql/server.ts`).
- **Test:** `disables introspection in production` (`tests/graphql-security.test.ts`).
- **En un proyecto real:** además de apagarla en producción, exigiría sesión
  para introspectar incluso en desarrollo.

## Falla 26 — Abuso de alias

- **Qué es:** cien `login` con alias (`a1: login(...)`, `a2: login(...)`) en
  una sola petición esquivan un rate limit contado por petición HTTP.
- **Cómo se observó:** una petición con muchos aliases cuenta como un solo
  intento para un limitador a nivel de ruta.
- **Corrección:** `aliasLimitRule` — máximo 10 aliases por operación
  (`src/graphql/security.ts`) y **rate limit por intento de login**, no por
  petición HTTP: el resolver cuenta cada intento fallido a través del
  middleware `limite-login` (5 intentos, ventana de 15 minutos), así que
  los `login` con alias dentro de una misma operación también se descuentan.
- **Test:** `rejects operations with too many aliases` +
  `tests/graphql-rate-limit.test.ts` + `tests/unit/limite-login.test.ts`.
- **En un proyecto real:** el limitador debe contar operaciones, no requests,
  y convivir con un WAF a nivel de edge.

## Falla 27 — Consultas profundas

- **Qué es:** `pedido { mesa { pedidos { mesa { pedidos … } } } }` anida
  relaciones hasta agotar la base.
- **Cómo se observó:** una query con 7 niveles de anidamiento pasaba la
  validación sin costo.
- **Corrección:** `depthLimit(6)` en las `validationRules` de Apollo.
- **Test:** `rejects operations that are too deep`.
- **En un proyecto real:** el límite se calibra por operación (queries públicas
  más estrictas) y se monitorea la profundidad promedio.

## Falla 28 — Consultas costosas y listas enormes

- **Qué es:** una sola operación puede pedir listas enormes o muchos campos
  caros (joins) y saturar la base.
- **Cómo se observó:** una operación con 11 consultas a `products` en
  aliases pasaba sin límite de costo.
- **Corrección:** `complexityLimitRule` — tope 100 por operación, los campos
  de listas (`products`, `orders`, `originReport`, `users`) pesan ×10 — y
  **todas las listas aplican `LIMIT 50` en SQL**: `listarConFiltros`
  (`src/services/pedidos.service.ts`), `catalogo.listar` y
  `comentarios.listar` (con tope acotado).
- **Test:** `rejects operations that are too complex` y
  `rejects operations with too many fields` (`tests/graphql-security.test.ts`);
  los topes por lista se prueban en los tests de cada resolver.
- **En un proyecto real:** costo calculado del AST completo (no solo campos),
  con paginación por cursor y caché.

## Falla 29 — Batching sin límite

- **Qué es:** un arreglo de 500 operaciones en un solo POST ejecuta todo de
  una vez, esquivando cualquier límite por petición.
- **Cómo se observó:** un body con arreglo de operaciones era aceptado tal cual.
- **Corrección:** middleware en `/graphql` que rechaza más de 5 operaciones
  con `429 TOO_MANY_REQUESTS` (`src/graphql/server.ts`).
- **Test:** `rejects batches with more than five operations`.
- **En un proyecto real:** o batching deshabilitado, o cola con límite real
  por usuario, no solo por request.

## Falla 30 — Autorización por campo ausente

- **Qué es:** una query pública llega a datos privados a través de una
  relación: `pedido { mesa { pedidos } }` — el pedido es público, pero la
  relación expone los pedidos de otras mesas.
- **Cómo se observó:** `pedido(id)` no exige sesión y la relación
  `mesa -> pedidos` heredaba esa publicidad.
- **Corrección:** `requireRole(context, "barista", "mozo", "admin")` en el
  resolver del campo `Table.orders` y en la query `orders(...)`
  (`src/graphql/resolvers/bar.ts` y `order.ts`): una query pública ya no
  llega a los pedidos de otras mesas a través de la relación.
- **Test:** `tests/graphql-bar-permissions.test.ts` (con sus casos de
  `FORBIDDEN` y `UNAUTHENTICATED` en `tests/graphql-bar.test.ts`).
- **En un proyecto real:** autorización por campo desde el diseño del esquema,
  o directivas `@auth(rol:)` verificadas en servidor.

## Falla 31 — Sugerencias del esquema

- **Qué es:** los mensajes "¿Quisiste decir cambiarRol?" revelan operaciones
  que no deberían ser públicas.
- **Cómo se observó:** una query con un typo (`curretUser`) devolvía la
  sugerencia con el nombre correcto del campo.
- **Corrección:** `formatGraphQLError` enmascara todo error de validación no
  reconocido con "Ocurrió un error inesperado." — ninguna sugerencia llega al
  cliente (`src/graphql/security.ts`).
- **Test:** `does not suggest field names in production`.
- **En un proyecto real:** apagar sugerencias en producción (hay plugins que
  las reescriben) y tratar el esquema como información sensible.

## Falla 32 — Tamaño de petición sin límite

- **Qué es:** un documento GraphQL de varios MB satura el parser y la memoria.
- **Cómo se observó:** un body enorme era aceptado y procesado entero.
- **Corrección:** `express.json({ limit: "100kb" })` en `src/app.ts`.
- **Test:** `rejects request bodies larger than 100 KB`.
- **En un proyecto real:** el límite se ajusta por endpoint y se devuelve
  `413` con cabecera `Retry-After` cuando corresponde.