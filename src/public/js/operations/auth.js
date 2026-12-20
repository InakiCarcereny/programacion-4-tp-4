/* Operaciones GraphQL de sesión. Los valores del usuario viajan siempre como
   variables: nunca se concatenan en el texto de la operación. */
var OperacionesAuth = {
  login:
    "mutation Login($username: String!, $password: String!) {" +
    "  login(username: $username, password: $password) {" +
    "    id username role" +
    "  }" +
    "}",

  logout: "mutation Logout { logout }",

  usuarioActual:
    "query UsuarioActual {" + "  currentUser { id username role }" + "}",
};
