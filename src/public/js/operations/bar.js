/* =============================================================================
   Operaciones GraphQL de la cola de la barra.

   Las consultas son constantes con nombre: el id y el estado viajan siempre en
   `variables`. Este módulo no toca el DOM ni hace fetch: usa consultar() de
   graphql.js. Pide solo los campos que muestra la pantalla.
   ============================================================================= */
var OperacionesBarra = (function () {
  var INTERVALO_REFRESCO_MS = 10000;

  var COLA_BARRA = `
    query ColaBarra {
      pendientes: orders(status: PENDING) {
        ...PedidoCola
      }
      enPreparacion: orders(status: IN_PREPARATION) {
        ...PedidoCola
      }
    }

    fragment PedidoCola on Order {
      id
      status
      createdAt
      table {
        number
      }
      items {
        quantity
        product {
          name
          size
        }
      }
    }
  `;

  var CAMBIAR_ESTADO = `
    mutation CambiarEstado($id: ID!, $status: OrderStatus!) {
      changeOrderStatus(id: $id, status: $status) {
        id
        status
      }
    }
  `;

  var USUARIO_ACTUAL = `
    query UsuarioActual {
      currentUser {
        id
        username
        role
      }
    }
  `;

  var INICIAR_SESION = `
    mutation IniciarSesion($username: String!, $password: String!) {
      login(username: $username, password: $password) {
        id
        username
        role
      }
    }
  `;

  var ACCIONES = {
    PENDING: [
      { texto: "Preparar", status: "IN_PREPARATION", clase: "btn" },
      { texto: "Cancelar", status: "CANCELLED", clase: "btn btn-ghost" },
    ],
    IN_PREPARATION: [
      { texto: "Marcar listo", status: "READY", clase: "btn" },
    ],
  };

  function accionesDeEstado(status) {
    return Object.prototype.hasOwnProperty.call(ACCIONES, status)
      ? ACCIONES[status].slice()
      : [];
  }

  function consultarCola() {
    return consultar(COLA_BARRA).then(function (datos) {
      return {
        pendientes: Array.isArray(datos.pendientes) ? datos.pendientes : [],
        enPreparacion: Array.isArray(datos.enPreparacion)
          ? datos.enPreparacion
          : [],
      };
    });
  }

  function cambiarEstado(id, status) {
    return consultar(CAMBIAR_ESTADO, { id: id, status: status }).then(
      function (datos) {
        return datos.changeOrderStatus;
      },
    );
  }

  function usuarioActual() {
    return consultar(USUARIO_ACTUAL).then(function (datos) {
      return datos.currentUser || null;
    });
  }

  function iniciarSesion(usuario, contrasena) {
    return consultar(INICIAR_SESION, {
      username: usuario,
      password: contrasena,
    }).then(function (datos) {
      return datos.login;
    });
  }

  return {
    INTERVALO_REFRESCO_MS: INTERVALO_REFRESCO_MS,
    COLA_BARRA: COLA_BARRA,
    CAMBIAR_ESTADO: CAMBIAR_ESTADO,
    USUARIO_ACTUAL: USUARIO_ACTUAL,
    INICIAR_SESION: INICIAR_SESION,
    accionesDeEstado: accionesDeEstado,
    consultarCola: consultarCola,
    cambiarEstado: cambiarEstado,
    usuarioActual: usuarioActual,
    iniciarSesion: iniciarSesion,
  };
})();
