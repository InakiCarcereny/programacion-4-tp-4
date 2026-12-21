# Especificación: sesión

## SDL (ya presente en `schema.graphql`)

```graphql
type User { id: ID! username: String! role: Role! }

type Query    { currentUser: User }
type Mutation {
  login(username: String!, password: String!): User!
  logout: Boolean!
}
```

El rol de la base (`admin`, `barista`, `mozo`, `cliente`) se expone como `ADMIN`, `BARISTA`, `WAITER`, `CUSTOMER`. La contraseña y su hash nunca forman parte de `User`.

## Criterios de aceptación

- **CA-1** Dado un usuario existente, cuando hace `login` con la contraseña correcta, entonces recibe `{ id, username, role }` y la respuesta trae `Set-Cookie: sid=...; HttpOnly; SameSite=Lax; Max-Age=1800`.
- **CA-2** Dado un usuario inexistente, cuando hace `login`, entonces recibe `UNAUTHENTICATED` con el mensaje «Usuario o contraseña incorrectos.».
- **CA-3** Dado un usuario existente, cuando hace `login` con una contraseña incorrecta, entonces recibe exactamente el mismo mensaje y el mismo código que en CA-2 (falla 17).
- **CA-4** Dado un `login` con usuario o contraseña vacíos, cuando se ejecuta, entonces recibe `BAD_USER_INPUT` y no se consulta la base.
- **CA-5** Dado un cliente con una sesión abierta, cuando vuelve a hacer `login`, entonces el `sid` anterior deja de ser válido y se emite uno nuevo (falla 14).
- **CA-6** Dado un cliente con sesión, cuando pide `currentUser`, entonces recibe su usuario; sin sesión recibe `null`, sin error.
- **CA-7** Dado un cliente con sesión, cuando hace `logout`, entonces recibe `true`, la cookie `sid` se borra y el `sid` anterior ya no autentica en el servidor (falla 16).
- **CA-8** Dado un cliente sin sesión, cuando hace `logout`, entonces recibe `true` (la operación es idempotente).
- **CA-9** Dada una sesión vencida (más de 30 minutos), cuando se pide `currentUser`, entonces recibe `null` (falla 15).
- **CA-10** Dada una IP con 5 intentos de login fallidos en 15 minutos, cuando intenta un sexto `login`, aunque las credenciales sean correctas, entonces recibe `TOO_MANY_REQUESTS` (falla 12).
- **CA-11** Dada una única petición con 10 `login` con alias y contraseñas incorrectas (el máximo de alias permitido), cuando se ejecuta, entonces se evalúa un solo intento (las mutaciones corren en serie y `login: User!` corta la operación en el primer error) y se cuenta un solo fallo; si la IP ya agotó el límite, el primer `login` devuelve `TOO_MANY_REQUESTS` sin consultar la base. El contador sube por intento ejecutado y nunca por petición, de modo que ningún agrupamiento de alias evita el límite (falla 26).
- **CA-12** Dados `login` exitosos, cuando se repiten, entonces no consumen el límite de intentos.
- **CA-13** Dada cualquier respuesta de estas operaciones, entonces no contiene `password`, hashes ni stack traces.

## Casos de error

| Situación | `extensions.code` |
|---|---|
| Credenciales incorrectas (usuario o contraseña) | `UNAUTHENTICATED` |
| Campos vacíos o demasiado largos | `BAD_USER_INPUT` |
| Límite de intentos superado | `TOO_MANY_REQUESTS` |
| Falla de base de datos | `INTERNAL_SERVER_ERROR` (mensaje genérico) |
