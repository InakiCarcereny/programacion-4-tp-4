# Diseño: pantalla de la cola de la barra

- `operations/bar.js` expone `OperacionesBarra` con `COLA_BARRA`,
  `CAMBIAR_ESTADO`, `USUARIO_ACTUAL`, `INICIAR_SESION`, `INTERVALO_REFRESCO_MS`,
  `consultarCola()`, `cambiarEstado(id, status)`, `usuarioActual()`,
  `iniciarSesion()` y `accionesDeEstado(status)`. No toca el DOM ni hace fetch.
- `barra.js` guarda la última cola recibida y solo la reemplaza cuando llega una
  respuesta correcta; los errores se muestran aparte con `textContent`.
- Un solo refresco en curso a la vez (no se superponen) y los botones se
  deshabilitan mientras se cambia un estado.
- Todo el texto de pedidos se inserta con `textContent`; sin scripts en línea.

## Riesgos de seguridad

XSS (fallas 5 a 7): nunca `innerHTML`. Inyección de GraphQL: valores solo como
variables. Autorización: el control real está en el servidor (falla 18); el
front solo muestra el mensaje.
