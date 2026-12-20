import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ApolloServer } from "@apollo/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { GraphQLContext } from "../../src/graphql/context";
import { buildResolvers } from "../../src/graphql/resolvers";
import * as pedidosService from "../../src/services/pedidos.service";
import type { Pedido } from "../../src/tipos";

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
    user: null,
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
