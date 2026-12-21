# Especificación: administración

## SDL (ya presente en `schema.graphql`)

```graphql
type OriginReport { origin: String! units: Int! revenue: Int! }

type Query {
  users: [User!]!
  originReport(from: String, to: String): [OriginReport!]!
}
type Mutation {
  changeUserRole(userId: ID!, role: Role!): User!
  testConnection(host: String!): Boolean!
}
```

Todas las operaciones exigen `ADMIN`. El control de rol se hace **antes** de validar la entrada.

## Criterios de aceptación

- **CA-1** Dado un admin, cuando pide `users`, entonces recibe como máximo 50 usuarios con `id`, `username` y `role`, sin ningún dato de contraseña.
- **CA-2** Dado un anónimo, cuando usa cualquier operación de este módulo, entonces recibe `UNAUTHENTICATED`; dado un cliente, mozo o barista, recibe `FORBIDDEN`.
- **CA-3** Dado un admin, cuando ejecuta `changeUserRole` sobre otro usuario, entonces recibe el usuario con el rol nuevo y el cambio queda guardado.
- **CA-4** Dado un admin, cuando ejecuta `changeUserRole` sobre su propio `id`, entonces recibe `FORBIDDEN` («No podés cambiar tu propio rol.») y el rol no cambia (falla 19).
- **CA-5** Dado un admin, cuando ejecuta `changeUserRole` sobre un id que no existe, entonces recibe `NOT_FOUND`.
- **CA-6** Dado un admin, cuando `userId` no es un entero positivo (`"abc"`, `"-3"`, `"1.5"`), entonces recibe `BAD_USER_INPUT`.
- **CA-7** Dado un admin, cuando pide `originReport` sin filtros, entonces recibe una fila por origen con `units` y `revenue` enteros, sin contar pedidos cancelados ni productos sin origen.
- **CA-8** Dado un admin, cuando pide `originReport(from, to)` con fechas ISO 8601, entonces solo cuenta los pedidos creados en ese rango (el día `to` se incluye completo).
- **CA-9** Dado un admin, cuando `from` o `to` no son fechas válidas, o `from` es posterior a `to`, entonces recibe `BAD_USER_INPUT` y no se llega a la base.
- **CA-10** Dado un admin, cuando manda en `from` un texto con comillas o SQL (`1' OR '1'='1`), entonces recibe `BAD_USER_INPUT` sin ningún detalle de SQL (falla 4).
- **CA-11** Dado un admin, cuando usa `testConnection` con un host de la lista blanca (`localhost`, `127.0.0.1` o `HOSTS_PROVEEDORES`), entonces recibe un booleano.
- **CA-12** Dado un admin, cuando usa `testConnection` con un host válido pero fuera de la lista blanca, entonces recibe `FORBIDDEN`.
- **CA-13** Dado un admin, cuando usa `testConnection` con metacaracteres de shell (`127.0.0.1; id`, `$(id)`, `a b`), entonces recibe `BAD_USER_INPUT` y no se ejecuta ningún proceso (falla 20).
- **CA-14** Dada cualquier respuesta de estas operaciones, entonces nunca incluye la salida del comando, `password` ni stack traces.

## Casos de error

| Situación | `extensions.code` |
|---|---|
| Sin sesión | `UNAUTHENTICATED` |
| Rol distinto de `ADMIN` | `FORBIDDEN` |
| Cambiar el propio rol | `FORBIDDEN` |
| Host fuera de la lista blanca | `FORBIDDEN` |
| Usuario inexistente | `NOT_FOUND` |
| `userId`, fechas o host inválidos | `BAD_USER_INPUT` |
| Falla de base de datos | `INTERNAL_SERVER_ERROR` (mensaje genérico) |
