/* Operaciones GraphQL del panel de administración. Piden solo los campos que
   cada pantalla muestra, y los valores del usuario viajan como variables. */
var OperacionesAdmin = {
  usuarios: "query Usuarios {" + "  users { id username role }" + "}",

  cambiarRol:
    "mutation CambiarRol($userId: ID!, $role: Role!) {" +
    "  changeUserRole(userId: $userId, role: $role) {" +
    "    id username role" +
    "  }" +
    "}",

  reportePorOrigen:
    "query ReportePorOrigen($from: String, $to: String) {" +
    "  originReport(from: $from, to: $to) {" +
    "    origin units revenue" +
    "  }" +
    "}",

  probarConexion:
    "mutation ProbarConexion($host: String!) {" +
    "  testConnection(host: $host)" +
    "}",
};
