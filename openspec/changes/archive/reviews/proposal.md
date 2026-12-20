# Propuesta: reseñas por GraphQL (backend)

## Por qué

Funcionalidad 7 del TP final. Hoy las reseñas se publican por la API REST
(`/api/comentarios`) con un nombre que escribe el propio cliente. La migración
las lleva a `POST /graphql`, exige sesión para publicar y mantiene las
correcciones del TP4 (falla 6, XSS almacenado, y falla 9, validación débil).

## Qué cambia

- Query pública `reviews`: lista las reseñas, la más nueva primero, máximo 50.
- Mutation `createReview(text, rating)`: exige sesión. El autor sale del
  usuario de la sesión, nunca del cliente.
- Validación con Zod: texto de 1 a 500 caracteres y puntaje entero de 1 a 5.
- El texto se guarda tal cual. El escape ocurre al mostrarlo en el front, que
  es otro cambio (`reviews-frontend`).

## Fuera de alcance

- La pantalla de reseñas del sitio (cambio `reviews-frontend`).
- Borrar o editar reseñas.
- Eliminar `comentarios.routes.ts` (limpieza final del equipo).

## Referencias

Funcionalidad 7 del TP. Fallas del TP4: 6 y 9. Tope de 50 filas:
`docs/graphql-CONTRATOS.md`.
