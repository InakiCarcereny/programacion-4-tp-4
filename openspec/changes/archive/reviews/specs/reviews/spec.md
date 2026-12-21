# Reseñas

## SDL (ya existe en `schema.graphql`, no se modifica)

```graphql
type Review { id: ID! author: String! text: String! rating: Int! createdAt: String! }

type Query    { reviews: [Review!]! }
type Mutation { createReview(text: String!, rating: Int!): Review! }
```

## Criterios de aceptación

- **CA-1** Dado que hay reseñas guardadas, cuando se consulta `reviews` sin
  sesión, entonces se devuelven con `id`, `author`, `text`, `rating` y
  `createdAt` en ISO 8601, de la más nueva a la más vieja.
- **CA-2** Dado que hay más de 50 reseñas, cuando se consulta `reviews`,
  entonces se devuelven como máximo 50.
- **CA-3** Dado que no hay sesión, cuando se ejecuta `createReview`, entonces
  falla con `UNAUTHENTICATED` y no se guarda nada.
- **CA-4** Dado un usuario con sesión, cuando ejecuta `createReview` con datos
  válidos, entonces se devuelve la reseña creada, su `author` es el nombre del
  usuario de la sesión (o su usuario si no tiene nombre) y aparece en `reviews`.
- **CA-5** Dado un usuario con sesión, cuando el texto está vacío o solo tiene
  espacios, entonces falla con `BAD_USER_INPUT` y no se guarda nada.
- **CA-6** Dado un usuario con sesión, cuando el texto supera los 500
  caracteres, entonces falla con `BAD_USER_INPUT`. Con exactamente 500 se
  acepta.
- **CA-7** Dado un usuario con sesión, cuando el puntaje es menor que 1, mayor
  que 5 o no es entero, entonces falla con `BAD_USER_INPUT`.
- **CA-8** Dado un texto con HTML (`<img src=x onerror=alert(1)>`), cuando se
  crea la reseña, entonces se guarda y se devuelve tal cual, sin modificar
  (falla 6 del TP4: el escape se hace al mostrarlo).
- **CA-9** Dado un error de validación, cuando se devuelve el mensaje, entonces
  no incluye lo que escribió el usuario.
- **CA-10** Dado un usuario con rol cliente, mozo, barista o admin, cuando
  ejecuta `createReview` con datos válidos, entonces se acepta: alcanza con
  tener sesión.
- **CA-11** Dado que no hay sesión y los datos son inválidos, cuando se ejecuta
  `createReview`, entonces falla con `UNAUTHENTICATED` (la sesión se comprueba
  antes que la validación).

## Errores

| Caso | `extensions.code` |
|---|---|
| Sin sesión al publicar | `UNAUTHENTICATED` |
| Texto fuera de 1–500 o puntaje fuera de 1–5 | `BAD_USER_INPUT` |
| Falla inesperada de la base | `INTERNAL_SERVER_ERROR` (mensaje genérico) |
