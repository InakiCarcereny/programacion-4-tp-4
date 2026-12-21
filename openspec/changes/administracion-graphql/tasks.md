# Tareas: administración por GraphQL

Cada tarea se cierra con su test en verde (`tests/graphql-users.test.ts`, `tests/graphql-authorization.test.ts`, `tests/graphql-admin.test.ts`, `tests/graphql-reports.test.ts`, `tests/graphql-connection.test.ts`, `tests/unit/graphql-admin-validation.test.ts`).

- [ ] T1 `changeUserRoleSchema`, `originReportSchema` y `testConnectionSchema` — CA-6, CA-9, CA-13 (unit).
- [ ] T2 `users` para admin, sin datos de contraseña — CA-1.
- [ ] T3 Permisos por rol en las cuatro operaciones — CA-2.
- [ ] T4 `changeUserRole` feliz — CA-3.
- [ ] T5 `changeUserRole` sobre uno mismo, inexistente e inválido — CA-4, CA-5, CA-6.
- [ ] T6 `originReport` sin filtros — CA-7.
- [ ] T7 `originReport` con rango y con entradas inválidas — CA-8, CA-9, CA-10.
- [ ] T8 `testConnection` con host permitido, fuera de la lista y con metacaracteres — CA-11, CA-12, CA-13.
- [ ] T9 Ninguna respuesta filtra salida de comandos, `password` ni stack — CA-14.
