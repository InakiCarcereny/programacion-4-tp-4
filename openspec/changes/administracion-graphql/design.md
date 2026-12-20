# Diseño: administración por GraphQL

## Resolvers

- `resolvers/user.ts`: `Query.users` y `Mutation.changeUserRole`.
- `resolvers/report.ts`: `Query.originReport`.
- `resolvers/admin.ts`: `Mutation.testConnection`.

Cada uno ejecuta primero `requireRole(context, "admin")`, después valida con Zod y por último llama al servicio. Los errores de servicio pasan por `toGraphQLError`.

## Servicios

- `usuarios.service.ts`: `listar()` pasa a devolver solo columnas públicas con `LIMIT 50` (el endpoint REST también deja de enviar hashes). `actualizar(id, { rol })` se reutiliza para el cambio de rol.
- `reportes.service.ts`: nueva `reportePorOrigen(desde, hasta)` con las fechas como parámetros (`$1`, `$2`), agrupada por `productos.variedad`, que ignora pedidos `cancelado` y productos sin origen. Las sumas de `pg` llegan como texto: se convierten con `Number()`.
- `conexion.service.ts` (nuevo): `probarConexion(host)` ejecuta `ping` con `spawn(..., { shell: false })`, argumentos separados y timeout; devuelve `true` o `false` según el código de salida y descarta la salida.

## Validación (Zod, `validation/admin-validation.ts`)

- `changeUserRoleSchema`: `userId` con `idPositivo`.
- `originReportSchema`: `from` y `to` opcionales en formato ISO 8601 (`YYYY-MM-DD` o fecha y hora), y `from <= to`.
- `testConnectionSchema`: host de 1 a 253 caracteres que cumple `^[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?$`.

## Riesgos de seguridad

- `userId` llega como string: se convierte a número **antes** de compararlo con `context.user.id`; si no, la comparación del propio rol nunca coincide (CA-4).
- Autorización por operación en cada resolver, sin depender del front ni de la ruta (fallas 18, 19 y 30).
- Inyección de comandos: lista blanca + regex + `shell: false`; el host no puede empezar con `-` (CA-13).
- La respuesta de `testConnection` es solo un booleano: no filtra salida del sistema (falla 21).
- Todas las listas tienen tope (falla 28).
