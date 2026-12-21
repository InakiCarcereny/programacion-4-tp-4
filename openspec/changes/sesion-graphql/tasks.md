# Tareas: sesión por GraphQL

Cada tarea se cierra con su test en verde (`tests/graphql-auth.test.ts`, `tests/graphql-session.test.ts`, `tests/graphql-rate-limit.test.ts`, `tests/unit/graphql-auth-validation.test.ts`, `tests/unit/graphql-user-mapper.test.ts`, `tests/unit/limite-login.test.ts`).

- [ ] T1 `toUser` mapea roles y descarta `password` — CA-13 (unit).
- [ ] T2 `loginSchema` rechaza vacíos y largos — CA-4 (unit).
- [ ] T3 Contador de intentos fallidos por IP — CA-10, CA-12 (unit).
- [ ] T4 `login` exitoso con cookie — CA-1.
- [ ] T5 `login` con usuario inexistente y con contraseña incorrecta, mismo mensaje — CA-2, CA-3.
- [ ] T6 `login` con campos vacíos — CA-4.
- [ ] T7 `login` regenera la sesión — CA-5.
- [ ] T8 `currentUser` con y sin sesión, y con sesión vencida — CA-6, CA-9.
- [ ] T9 `logout` invalida la sesión en el servidor — CA-7, CA-8.
- [ ] T10 Límite por intento, incluidos los alias, en `tests/graphql-rate-limit.test.ts` — CA-10, CA-11, CA-12.
- [ ] T11 Ninguna respuesta filtra `password` ni stack — CA-13.
