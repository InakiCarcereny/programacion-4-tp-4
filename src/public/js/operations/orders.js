var MUTACION_CREAR_PEDIDO = `
  mutation CrearPedido($input: NewOrderInput!) {
    createOrder(input: $input) {
      id
      status
      total
      createdAt
      table {
        number
      }
      items {
        quantity
        subtotal
        product {
          name
        }
      }
    }
  }
`;

var CONSULTA_PEDIDO = `
  query Pedido($id: ID!) {
    order(id: $id) {
      id
      status
      total
      createdAt
      table {
        number
      }
      items {
        quantity
        subtotal
        product {
          name
        }
      }
    }
  }
`;

async function crearPedido(input) {
  var datos = await consultar(MUTACION_CREAR_PEDIDO, { input: input });
  return datos.createOrder;
}

async function obtenerPedido(id) {
  var datos = await consultar(CONSULTA_PEDIDO, { id: id });
  return datos.order;
}
