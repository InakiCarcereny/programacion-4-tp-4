var OperacionesAdmin = {
  usuarios:
    "query Usuarios {" +
    "  users { id username role }" +
    "}",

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

  pedidos:
    "query PedidosAdmin {" +
    "  orders {" +
    "    id" +
    "    status" +
    "    total" +
    "    createdAt" +
    "    table { number }" +
    "  }" +
    "}",

  cambiarEstadoPedido:
    "mutation CambiarEstadoPedido($id: ID!, $status: OrderStatus!) {" +
    "  changeOrderStatus(id: $id, status: $status) {" +
    "    id" +
    "    status" +
    "  }" +
    "}",

  productos:
    "query ProductosAdmin {" +
    "  products {" +
    "    id" +
    "    name" +
    "    type" +
    "    variety { name }" +
    "    price" +
    "  }" +
    "}",
};