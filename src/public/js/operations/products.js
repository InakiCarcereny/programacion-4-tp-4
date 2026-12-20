var CONSULTA_PRODUCTOS = `
  query Productos($filter: ProductFilter) {
    products(filter: $filter) {
      id
      type
      name
      size
      price
      variety {
        name
        description
      }
    }
  }
`;

var CONSULTA_PRODUCTO = `
  query Producto($id: ID!) {
    product(id: $id) {
      id
      type
      name
      size
      price
      variety {
        name
        description
      }
    }
  }
`;

async function obtenerProductos(filtro) {
  var datos = await consultar(CONSULTA_PRODUCTOS, { filter: filtro || null });
  return datos.products;
}

async function obtenerProducto(id) {
  var datos = await consultar(CONSULTA_PRODUCTO, { id: id });
  return datos.product;
}
