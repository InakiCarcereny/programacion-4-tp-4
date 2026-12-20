# Propuesta: reseñas en el sitio (frontend)

## Por qué

Funcionalidad 7 del TP, parte visible. La sección de reseñas de `index.html`
todavía usa la API REST (`/api/comentarios`) y pide un nombre al visitante. Con
el backend GraphQL ya listo (cambio `reviews`), el front debe usar `consultar()`
y respetar las fallas 5, 6 y 7 del TP4.

## Qué cambia

- Nuevo módulo `src/public/js/operations/reviews.js` con las operaciones como
  constantes con nombre y las funciones que llaman a `consultar()`.
- `app.js`: solo la sección de reseñas pasa a usar ese módulo.
- `index.html`: se carga `graphql.js` y `operations/reviews.js`; el formulario
  ya no pide nombre (el autor sale de la sesión) y suma un acceso mínimo para
  iniciar sesión.

## Fuera de alcance

- Catálogo y carrito (persona 2) y login del panel (persona 3).
- El resolver `login` en sí: el formulario depende de que persona 3 lo termine.
