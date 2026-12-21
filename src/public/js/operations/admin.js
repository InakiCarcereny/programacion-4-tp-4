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