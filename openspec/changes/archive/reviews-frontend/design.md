# Diseño: reseñas en el sitio

- `operations/reviews.js` expone un objeto global `OperacionesResenas` con las
  constantes (`LISTAR_RESENAS`, `CREAR_RESENA`, `USUARIO_ACTUAL`,
  `INICIAR_SESION`) y las funciones `listarResenas`, `crearResena`,
  `usuarioActual`, `iniciarSesion` y `estrellas`. No toca el DOM ni hace fetch.
- `app.js` mantiene sus ayudantes (`crearEl`, `texto`, `reemplazarHijos`) y solo
  conecta el módulo con la pantalla. Los textos se insertan con `textContent`.
- Orden de scripts en `index.html`: `graphql.js`, `operations/reviews.js`,
  `app.js` (respeta la CSP `script-src 'self'`: sin scripts en línea).
- Si P2 también agrega scripts, el orden se resuelve juntando ambas listas.

## Riesgos de seguridad

XSS almacenado (falla 6) y XSS reflejado (falla 5): `textContent` siempre.
Inyección de GraphQL: valores solo como variables. Un único cliente HTTP:
`consultar()`.
