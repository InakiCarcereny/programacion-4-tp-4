# Propuesta: sesión por GraphQL (funcionalidad 8)

## Qué cambia

`login`, `logout` y `currentUser` pasan a vivir en `POST /graphql` y reutilizan la sesión del TP4 (`middleware/sesion.ts`): cookie `sid` HttpOnly + SameSite=Lax, expiración de 30 minutos, regeneración del id al iniciar sesión e invalidación en el servidor al cerrarla.

También se migra el límite de intentos de login (falla 12 del TP4): se cuenta **por intento** dentro del resolver y no por petición HTTP, porque una sola petición puede traer varios `login` con alias (falla 26).

## Por qué

- Funcionalidad 8 del TP final.
- Las fallas 12 (fuerza bruta), 13 a 16 (sesiones), 17 (enumeración de usuarios) y 26 (abuso de alias) tienen que seguir cubiertas al sacar las rutas REST.

## Fuera de alcance

- Registro de usuarios y recuperación de contraseña.
- Cambio de contraseña (`/api/admin/cambiar-contrasena` no está en el esquema de referencia).
- Los límites globales de alias, profundidad, complejidad y batching (`security.ts`, infraestructura).
- Eliminar las rutas REST: lo hace la integración final.
