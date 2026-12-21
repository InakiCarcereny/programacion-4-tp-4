# Diseño: reseñas (backend)

## Archivos

| Archivo | Qué hace |
|---|---|
| `src/graphql/validation/review-validation.ts` | Esquema Zod `createReviewInput`: texto de 1 a 500 caracteres (se recortan espacios en los bordes) y puntaje entero de 1 a 5. Mensajes en castellano que no reflejan la entrada. |
| `src/graphql/resolvers/review.ts` | `Query.reviews` y `Mutation.createReview`. Convierte cada fila de `comentarios` a `Review` (`autor→author`, `texto→text`, `calificacion→rating`, `creado_en→createdAt` ISO). |
| `src/services/comentarios.service.ts` | `listar()` pasa a usar `LIMIT 50` (consulta parametrizada). La validación existente (autor, texto hasta 1000, calificación) queda como segunda barrera. |

## Flujo de `createReview`

1. `requireAuth(context)`: sin sesión, `UNAUTHENTICATED` (CA-3 y CA-11).
2. Validación Zod con el helper `validar`: errores a `BAD_USER_INPUT`.
3. `comentarios.crear(...)` con el autor tomado de la sesión.
4. Cualquier error inesperado pasa por `toGraphQLError`.

## Loaders

No hacen falta: una reseña no tiene relaciones con otros tipos.

## Riesgos de seguridad

- XSS almacenado (falla 6): el servidor guarda el texto sin tocarlo.
- Suplantación: el autor viene de la sesión, no de un argumento.
- Consulta costosa (falla 28): tope de 50 filas.
- Mensajes que filtran información (fallas 22 y 31): errores de Zod fijos y
  `formatError` del equipo.

## Decisiones que necesitan aprobación

1. El autor sale de la sesión (`nombre`, o `username` si no tiene), porque
   `createReview` no recibe autor.
2. `reviews` es pública, como pide el TP.
3. El texto se recorta en los bordes (`trim`) pero no se escapa ni se modifica.
4. El tope de 50 se aplica en el servicio, no en el resolver.
