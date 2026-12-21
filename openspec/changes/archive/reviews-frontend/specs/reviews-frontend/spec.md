# Reseñas en el sitio

## Operaciones GraphQL que usa (el schema no cambia)

```graphql
query Resenas { reviews { id author text rating createdAt } }
mutation CrearResena($text: String!, $rating: Int!) { createReview(text: $text, rating: $rating) { id author text rating createdAt } }
query UsuarioActual { currentUser { id username role } }
mutation IniciarSesion($username: String!, $password: String!) { login(username: $username, password: $password) { id username role } }
```

## Criterios de aceptación

- **CA-1** Dado el módulo de reseñas, cuando se leen sus operaciones, entonces
  son constantes con nombre y piden solo los campos que la pantalla muestra.
- **CA-2** Dado un texto con comillas, llaves o código GraphQL, cuando se publica
  una reseña, entonces el texto viaja solo como variable y nunca dentro de la
  operación (inyección de GraphQL).
- **CA-3** Dadas las credenciales del visitante, cuando inicia sesión, entonces
  viajan como variables.
- **CA-4** Dada una respuesta sin reseñas, cuando se pide la lista, entonces se
  obtiene una lista vacía.
- **CA-5** Dado que nadie inició sesión, cuando se pide el usuario actual,
  entonces se obtiene `null`.
- **CA-6** Dado un error de GraphQL, cuando falla una operación, entonces el
  mensaje original llega intacto a quien la llamó.
- **CA-7** Dado un puntaje, cuando se dibujan las estrellas, entonces hay una por
  punto, entre 0 y 5, y un valor inválido no dibuja ninguna.
- **CA-8** Dado el código del front, cuando se revisan el módulo y `app.js`,
  entonces no usan `innerHTML`, el módulo no usa `fetch` y `app.js` ya no llama
  a `/comentarios`.
- **CA-9** (visual, se prueba a mano) Dado un error al publicar, cuando se
  muestra el mensaje, entonces el texto y el puntaje escritos se conservan.

## Errores

Los muestra el front con `textContent` y el mensaje del servidor, sin cambios.
