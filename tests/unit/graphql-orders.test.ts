import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ApolloServer } from "@apollo/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { GraphQLContext } from "../../src/graphql/context";
import { buildResolvers } from "../../src/graphql/resolvers";
import * as pedidosService from "../../src/services/pedidos.service";
import type { Pedido, UsuarioSesion } from "../../src/tipos";

vi.mock("../../src/services/pedidos.service");

const schemaPath = path.join(__dirname, "../../src/graphql/schema.graphql");
const typeDefs = fs.readFileSync(schemaPath, "utf8");

function crearLoadersFalsos() {
  return {
    productsById: { load: vi.fn() },
    itemsByOrderId: { load: vi.fn() },
    tablesById: { load: vi.fn() },
    ordersByTableId: { load: vi.fn() },
  };
}

type LoadersFalsos = ReturnType<typeof crearLoadersFalsos>;

async function ejecutar(
  query: string,
  variables: Record<string, unknown>,
  loaders: LoadersFalsos,
  usuario: UsuarioSesion | null = null,
) {
  const server = new ApolloServer<GraphQLContext>({
    typeDefs,
    resolvers: buildResolvers(false),
  });
  const contextValue: GraphQLContext = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    request: {} as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    response: {} as any,
    session: null,
    user: usuario,
    loaders: loaders as unknown as GraphQLContext["loaders"],
  };
  const respuesta = await server.executeOperation(
    { query, variables },
    { contextValue },
  );
  assert.equal(respuesta.body.kind, "single");
  return respuesta.body.singleResult;
}

function pedidoDeFixture(overrides: Partial<Pedido> = {}): Pedido {
  return {
    id: 31,
    mesa: null,
    cliente: null,
    mesa_id: 4,
    estado: "pendiente",
    total: 17220,
    creado_en: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

function usuarioDeFixture(rol: string): UsuarioSesion {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { id: 1, username: "staff", rol, nombre: "Staff" } as any;
}

const CREATE_ORDER = `
  mutation CreateOrder($input: NewOrderInput!) {
    createOrder(input: $input) {
      id
      status
      total
      table { number }
    }
  }
`;

describe("Mutation.createOrder (funcionalidad #4)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("CA-1: crea el pedido con mesa y calcula el total", async () => {
    const loaders = crearLoadersFalsos();
    loaders.tablesById.load.mockResolvedValue({ id: 4, numero: 4 });
    vi.mocked(pedidosService.crearConMesa).mockResolvedValue(pedidoDeFixture());

    const resultado = await ejecutar(
      CREATE_ORDER,
      { input: { tableId: 4, items: [{ productId: "5", quantity: 2 }] } },
      loaders,
    );

    assert.equal(resultado.errors, undefined);
    expect(pedidosService.crearConMesa).toHaveBeenCalledWith({
      mesaId: 4,
      items: [{ productoId: 5, cantidad: 2 }],
    });
    const creado = JSON.parse(JSON.stringify(resultado.data?.createOrder));
    assert.equal(creado.status, "PENDING");
    assert.equal(creado.total, 17220);
  });

  test("CA-2: sin mesa, no valida ninguna y crea con mesaId null", async () => {
    const loaders = crearLoadersFalsos();
    vi.mocked(pedidosService.crearConMesa).mockResolvedValue(
      pedidoDeFixture({ mesa_id: null }),
    );

    const resultado = await ejecutar(
      CREATE_ORDER,
      { input: { items: [{ productId: "5", quantity: 1 }] } },
      loaders,
    );

    assert.equal(resultado.errors, undefined);
    expect(loaders.tablesById.load).not.toHaveBeenCalled();
    expect(pedidosService.crearConMesa).toHaveBeenCalledWith(
      expect.objectContaining({ mesaId: null }),
    );
  });

  test("CA-3: mesa inexistente devuelve BAD_USER_INPUT y no crea el pedido", async () => {
    const loaders = crearLoadersFalsos();
    loaders.tablesById.load.mockResolvedValue(null);

    const resultado = await ejecutar(
      CREATE_ORDER,
      { input: { tableId: 999, items: [{ productId: "5", quantity: 1 }] } },
      loaders,
    );

    assert.ok(resultado.errors?.[0]);
    assert.equal(resultado.errors[0].extensions?.code, "BAD_USER_INPUT");
    expect(pedidosService.crearConMesa).not.toHaveBeenCalled();
  });

  test("CA-4: el service rechaza un producto inexistente y se mapea a BAD_USER_INPUT", async () => {
    const loaders = crearLoadersFalsos();
    loaders.tablesById.load.mockResolvedValue({ id: 4, numero: 4 });
    const error = new Error("El producto solicitado no existe.") as Error & {
      status?: number;
    };
    error.status = 400;
    vi.mocked(pedidosService.crearConMesa).mockRejectedValue(error);

    const resultado = await ejecutar(
      CREATE_ORDER,
      { input: { tableId: 4, items: [{ productId: "999", quantity: 1 }] } },
      loaders,
    );

    assert.ok(resultado.errors?.[0]);
    assert.equal(resultado.errors[0].extensions?.code, "BAD_USER_INPUT");
  });

  test("CA-5: rechaza un pedido sin ítems", async () => {
    const loaders = crearLoadersFalsos();

    const resultado = await ejecutar(
      CREATE_ORDER,
      { input: { tableId: 4, items: [] } },
      loaders,
    );

    assert.ok(resultado.errors?.[0]);
    assert.equal(resultado.errors[0].extensions?.code, "BAD_USER_INPUT");
    expect(pedidosService.crearConMesa).not.toHaveBeenCalled();
  });

  test("CA-5b: rechaza un pedido con más de 20 ítems", async () => {
    const loaders = crearLoadersFalsos();
    const items = Array.from({ length: 21 }, (_, i) => ({
      productId: String(i + 1),
      quantity: 1,
    }));

    const resultado = await ejecutar(
      CREATE_ORDER,
      { input: { tableId: 4, items } },
      loaders,
    );

    assert.ok(resultado.errors?.[0]);
    assert.equal(resultado.errors[0].extensions?.code, "BAD_USER_INPUT");
  });

  test("CA-6: rechaza una cantidad fuera de 1-20", async () => {
    const loaders = crearLoadersFalsos();

    const resultado = await ejecutar(
      CREATE_ORDER,
      { input: { tableId: 4, items: [{ productId: "5", quantity: 21 }] } },
      loaders,
    );

    assert.ok(resultado.errors?.[0]);
    assert.equal(resultado.errors[0].extensions?.code, "BAD_USER_INPUT");
  });

  test("CA-7: Order.table resuelve la mesa vía loader", async () => {
    const loaders = crearLoadersFalsos();
    loaders.tablesById.load.mockResolvedValue({ id: 4, numero: 4 });
    vi.mocked(pedidosService.crearConMesa).mockResolvedValue(pedidoDeFixture());

    const resultado = await ejecutar(
      CREATE_ORDER,
      { input: { tableId: 4, items: [{ productId: "5", quantity: 2 }] } },
      loaders,
    );

    assert.equal(resultado.errors, undefined);
    assert.deepEqual(
      JSON.parse(JSON.stringify(resultado.data?.createOrder)).table,
      { number: 4 },
    );
  });
});

const ORDER_QUERY = `
  query Order($id: ID!) {
    order(id: $id) {
      id
      status
      total
      table { number }
      items {
        quantity
        subtotal
        product { id name }
      }
    }
  }
`;

describe("Query.order (funcionalidad #5)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("CA-1: devuelve el pedido con mesa, estado e items resueltos", async () => {
    vi.mocked(pedidosService.obtenerPorId).mockResolvedValue(pedidoDeFixture());

    const loaders = crearLoadersFalsos();
    loaders.tablesById.load.mockResolvedValue({ id: 4, numero: 4 });
    loaders.itemsByOrderId.load.mockResolvedValue([
      {
        id: 1,
        pedido_id: 31,
        producto_id: 5,
        cantidad: 2,
        precio_unitario: 2500,
        producto_nombre: "Espresso Brasil",
      },
      {
        id: 2,
        pedido_id: 31,
        producto_id: 7,
        cantidad: 1,
        precio_unitario: 3000,
        producto_nombre: "Medialuna",
      },
    ]);
    loaders.productsById.load.mockImplementation((id: number) => {
      if (id === 5) {
        return Promise.resolve({
          id: 5,
          tipo: "espresso",
          nombre: "Espresso Brasil",
          tamano: "chico",
          gramos: 18,
          variedad: "Brasil",
          precio_base: 500,
          precio_por_gramo: 111,
          activo: true,
        });
      }
      if (id === 7) {
        return Promise.resolve({
          id: 7,
          tipo: "pasteleria",
          nombre: "Medialuna",
          tamano: null,
          gramos: null,
          variedad: null,
          precio_base: 3000,
          precio_por_gramo: 0,
          activo: true,
        });
      }
      return Promise.resolve(null);
    });

    const respuesta = await ejecutar(ORDER_QUERY, { id: "31" }, loaders);

    assert.equal(respuesta.errors, undefined);
    assert.deepEqual(JSON.parse(JSON.stringify(respuesta.data?.order)), {
      id: "31",
      status: "PENDING",
      total: 17220,
      table: { number: 4 },
      items: [
        {
          quantity: 2,
          subtotal: 5000,
          product: { id: "5", name: "Espresso Brasil" },
        },
        {
          quantity: 1,
          subtotal: 3000,
          product: { id: "7", name: "Medialuna" },
        },
      ],
    });
  });

  test("CA-2: sin mesa, table es null y no se consulta tablesById", async () => {
    vi.mocked(pedidosService.obtenerPorId).mockResolvedValue(
      pedidoDeFixture({ mesa_id: null }),
    );

    const loaders = crearLoadersFalsos();
    loaders.itemsByOrderId.load.mockResolvedValue([]);

    const respuesta = await ejecutar(ORDER_QUERY, { id: "31" }, loaders);

    assert.equal(respuesta.errors, undefined);
    assert.deepEqual(JSON.parse(JSON.stringify(respuesta.data?.order)), {
      id: "31",
      status: "PENDING",
      total: 17220,
      table: null,
      items: [],
    });
    expect(loaders.tablesById.load).not.toHaveBeenCalled();
  });

  test("CA-3: id inexistente devuelve null sin error", async () => {
    vi.mocked(pedidosService.obtenerPorId).mockResolvedValue(null);

    const loaders = crearLoadersFalsos();
    const respuesta = await ejecutar(ORDER_QUERY, { id: "999" }, loaders);

    assert.equal(respuesta.errors, undefined);
    assert.equal(respuesta.data?.order, null);
  });

  test("CA-4: id inválido devuelve BAD_USER_INPUT y no consulta el service", async () => {
    const loaders = crearLoadersFalsos();
    const respuesta = await ejecutar(ORDER_QUERY, { id: "-1" }, loaders);

    assert.equal(respuesta.data?.order, null);
    assert.equal(respuesta.errors?.[0]?.extensions?.code, "BAD_USER_INPUT");
    expect(pedidosService.obtenerPorId).not.toHaveBeenCalled();
  });
});

const ORDERS_QUERY = `
  query Orders($tableId: Int, $status: OrderStatus) {
    orders(tableId: $tableId, status: $status) {
      id
      status
    }
  }
`;

const CHANGE_STATUS_MUTATION = `
  mutation ChangeOrderStatus($id: ID!, $status: OrderStatus!) {
    changeOrderStatus(id: $id, status: $status) {
      id
      status
    }
  }
`;

describe("Query.orders (funcionalidad #6)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("CA-1: un barista sin filtros recibe la lista mapeada", async () => {
    vi.mocked(pedidosService.listarConFiltros).mockResolvedValue([
      pedidoDeFixture({ id: 31, estado: "pendiente" }),
      pedidoDeFixture({ id: 32, estado: "listo" }),
    ]);

    const loaders = crearLoadersFalsos();
    const respuesta = await ejecutar(
      ORDERS_QUERY,
      {},
      loaders,
      usuarioDeFixture("barista"),
    );

    assert.equal(respuesta.errors, undefined);
    assert.deepEqual(JSON.parse(JSON.stringify(respuesta.data?.orders)), [
      { id: "31", status: "PENDING" },
      { id: "32", status: "READY" },
    ]);
  });

  test("CA-2: filtro status=PENDING se mapea a ['pendiente','abierto']", async () => {
    vi.mocked(pedidosService.listarConFiltros).mockResolvedValue([]);

    const loaders = crearLoadersFalsos();
    await ejecutar(
      ORDERS_QUERY,
      { status: "PENDING" },
      loaders,
      usuarioDeFixture("barista"),
    );

    expect(pedidosService.listarConFiltros).toHaveBeenCalledWith({
      estados: ["pendiente", "abierto"],
    });
  });

  test("CA-3: filtro tableId se pasa como mesaId", async () => {
    vi.mocked(pedidosService.listarConFiltros).mockResolvedValue([]);

    const loaders = crearLoadersFalsos();
    await ejecutar(
      ORDERS_QUERY,
      { tableId: 4 },
      loaders,
      usuarioDeFixture("barista"),
    );

    expect(pedidosService.listarConFiltros).toHaveBeenCalledWith({
      mesaId: 4,
    });
  });

  test("CA-4: sin sesión devuelve UNAUTHENTICATED y no consulta el service", async () => {
    const loaders = crearLoadersFalsos();
    const respuesta = await ejecutar(ORDERS_QUERY, {}, loaders);

    assert.equal(respuesta.errors?.[0]?.extensions?.code, "UNAUTHENTICATED");
    expect(pedidosService.listarConFiltros).not.toHaveBeenCalled();
  });

  test("CA-5: sin rol de staff devuelve FORBIDDEN y no consulta el service", async () => {
    const loaders = crearLoadersFalsos();
    const respuesta = await ejecutar(
      ORDERS_QUERY,
      {},
      loaders,
      usuarioDeFixture("cliente"),
    );

    assert.equal(respuesta.errors?.[0]?.extensions?.code, "FORBIDDEN");
    expect(pedidosService.listarConFiltros).not.toHaveBeenCalled();
  });
});

describe("Mutation.changeOrderStatus (funcionalidad #6)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("CA-6: un barista cambia el estado y recibe el pedido actualizado", async () => {
    vi.mocked(pedidosService.obtenerPorId).mockResolvedValue(
      pedidoDeFixture({ estado: "pendiente" }),
    );
    vi.mocked(pedidosService.cambiarEstadoSi).mockResolvedValue(
      pedidoDeFixture({ estado: "en_preparacion" }),
    );

    const loaders = crearLoadersFalsos();
    const respuesta = await ejecutar(
      CHANGE_STATUS_MUTATION,
      { id: "31", status: "IN_PREPARATION" },
      loaders,
      usuarioDeFixture("barista"),
    );

    assert.equal(respuesta.errors, undefined);
    expect(pedidosService.cambiarEstadoSi).toHaveBeenCalledWith(
      31,
      ["pendiente", "abierto"],
      "en_preparacion",
    );
    assert.deepEqual(
      JSON.parse(JSON.stringify(respuesta.data?.changeOrderStatus)),
      {
        id: "31",
        status: "IN_PREPARATION",
      },
    );
  });

  test("CA-7: pedido inexistente devuelve NOT_FOUND", async () => {
    vi.mocked(pedidosService.obtenerPorId).mockResolvedValue(null);

    const loaders = crearLoadersFalsos();
    const respuesta = await ejecutar(
      CHANGE_STATUS_MUTATION,
      { id: "999", status: "READY" },
      loaders,
      usuarioDeFixture("barista"),
    );

    assert.equal(respuesta.errors?.[0]?.extensions?.code, "NOT_FOUND");
  });

  test("CA-8: id inválido devuelve BAD_USER_INPUT y no consulta el service", async () => {
    const loaders = crearLoadersFalsos();
    const respuesta = await ejecutar(
      CHANGE_STATUS_MUTATION,
      { id: "-1", status: "READY" },
      loaders,
      usuarioDeFixture("barista"),
    );

    assert.equal(respuesta.errors?.[0]?.extensions?.code, "BAD_USER_INPUT");
    expect(pedidosService.cambiarEstado).not.toHaveBeenCalled();
  });

  test("CA-9: sin rol de staff devuelve FORBIDDEN y no consulta el service", async () => {
    const loaders = crearLoadersFalsos();
    const respuesta = await ejecutar(
      CHANGE_STATUS_MUTATION,
      { id: "31", status: "READY" },
      loaders,
      usuarioDeFixture("cliente"),
    );

    assert.equal(respuesta.errors?.[0]?.extensions?.code, "FORBIDDEN");
    expect(pedidosService.cambiarEstado).not.toHaveBeenCalled();
  });
});
