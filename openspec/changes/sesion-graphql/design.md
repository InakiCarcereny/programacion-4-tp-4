# Diseño: sesión por GraphQL

## Resolvers (`resolvers/auth.ts`)

- `Mutation.login`: valida con `loginSchema`, comprueba el límite de intentos, llama a `usuarios.autenticar`, ejecuta `destruirSesion` + `crearSesion` sobre `context.request` / `context.response` y devuelve `toUser`.
- `Mutation.logout`: `destruirSesion` + `clearCookie('sid', { path: '/' })`; devuelve `true`.
- `Query.currentUser`: lee `context.user` (ya resuelto desde la cookie) y devuelve `toUser` o `null`.

## Servicios y módulos

- `services/usuarios.service.ts`: se reutiliza `autenticar` (consulta parametrizada + `bcrypt.compare`). No cambia.
- `middleware/limite-login.ts` (nuevo): contador en memoria de intentos **fallidos** por IP, ventana de 15 minutos, máximo 5. Expone `intentosAgotados`, `registrarFallo` y `reiniciarIntentos`. El login exitoso no cuenta.
- `graphql/user-mapper.ts` (nuevo): `toUser(fila)` convierte la fila de la base al tipo GraphQL (mapea `rol` a `Role` y descarta `password`).

## Validación (Zod, `validation/auth-validation.ts`)

`loginSchema`: `username` de 1 a 50 caracteres, `password` de 1 a 128. Un fallo se convierte en `BAD_USER_INPUT`.

## Riesgos de seguridad

- Enumeración de usuarios: un único mensaje para ambos fallos (CA-2 y CA-3). La diferencia de tiempos (bcrypt solo corre si el usuario existe) queda como riesgo residual documentado.
- Fuerza bruta con alias: el límite se cuenta dentro del resolver, por intento (CA-11).
- Fijación de sesión: se destruye la sesión previa antes de crear la nueva (CA-5).
- Cookie: la fija `crearSesion` (HttpOnly, SameSite=Lax, `secure` en producción).
- La clave del contador es `request.ip`; detrás de un proxy hay que configurar `trust proxy`, de lo contrario todos comparten el mismo contador.
