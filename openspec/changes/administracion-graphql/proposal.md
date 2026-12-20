# Propuesta: administración por GraphQL (funcionalidad 9)

## Qué cambia

`users`, `changeUserRole`, `originReport` y `testConnection` pasan a `POST /graphql`, reservadas al rol `ADMIN`. Mantienen las correcciones del TP4: un usuario no puede cambiarse su propio rol (falla 19), el host de `testConnection` se valida contra una lista blanca sin invocar un shell (falla 20) y las consultas del reporte van parametrizadas (falla 4).

## Por qué

- Funcionalidad 9 del TP final.
- Fallas 18 a 20 y 30 (autorización por campo): el control se hace en cada resolver, nunca solo en el front.

## Fuera de alcance

- Alta o baja de usuarios y cambio de contraseña.
- ABM de productos y subida de imágenes (la subida queda como única ruta REST).
- Paginación por argumento: la lista de usuarios tiene un tope fijo de 50.
