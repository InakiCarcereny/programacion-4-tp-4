/* =============================================================================
   Operaciones GraphQL de las reseñas.

   Las consultas son constantes con nombre: los valores del usuario viajan
   siempre en `variables`, nunca dentro del texto de la operación. Este módulo
   no toca el DOM ni hace fetch: usa consultar() de graphql.js.
   ============================================================================= */
var OperacionesResenas = (function () {
  var LISTAR_RESENAS = `
    query Resenas {
      reviews {
        id
        author
        text
        rating
        createdAt
      }
    }
  `;

  var CREAR_RESENA = `
    mutation CrearResena($text: String!, $rating: Int!) {
      createReview(text: $text, rating: $rating) {
        id
        author
        text
        rating
        createdAt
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

  function listarResenas() {
    return consultar(LISTAR_RESENAS).then(function (datos) {
      return Array.isArray(datos.reviews) ? datos.reviews : [];
    });
  }

  function crearResena(texto, puntaje) {
    return consultar(CREAR_RESENA, { text: texto, rating: puntaje }).then(
      function (datos) {
        return datos.createReview;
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

  function estrellas(puntaje) {
    var n = Math.floor(Number(puntaje));
    if (!isFinite(n) || n < 1) return "";
    return "★".repeat(Math.min(n, 5));
  }

  return {
    LISTAR_RESENAS: LISTAR_RESENAS,
    CREAR_RESENA: CREAR_RESENA,
    USUARIO_ACTUAL: USUARIO_ACTUAL,
    INICIAR_SESION: INICIAR_SESION,
    listarResenas: listarResenas,
    crearResena: crearResena,
    usuarioActual: usuarioActual,
    iniciarSesion: iniciarSesion,
    estrellas: estrellas,
  };
})();
