import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ApolloServer } from "@apollo/server";
import { beforeEach, describe, test, vi } from "vitest";
import { query } from "../../src/db";
import type { GraphQLContext } from "../../src/graphql/context";
import { createGraphQLLoaders } from "../../src/graphql/loaders";
import { buildResolvers } from "../../src/graphql/resolvers";
import * as pedidosService from "../../src/services/pedidos.service";
import type { Pedido, UsuarioSesion } from "../../src/tipos";

vi.mock("../../src/services/pedidos.service");
vi.mock("../../src/db", () => ({ query: vi.fn() }));

const schemaPath = path.join(__dirname, "../../src/graphql/schema.graphql");
const typeDefs = fs.readFileSync(schemaPath, "utf8");

function usuarioDeFixture(rol: string): UsuarioSesion {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { id: 1, username: "staff", rol, nombre: "Staff" } as any;
}

function pedidoDeFixture(overrides: Partial<Pedido> = {}): Pedido {
  return {
    id: 31,
    mesa: null,
    cliente: null,
    mesa_id: null,
    estado: "pendiente",
    total: 5000,
    creado_en: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

async function ejecutar(gql: string, variables: Record<string, unknown>) {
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
    user: usuarioDeFixture("barista"),
    loaders: createGraphQLLoaders(),
  };
  const respuesta = await server.executeOperation(
    { query: gql, variables },
    { contextValue },
  );
  assert.equal(respuesta.body.kind, "single");
  return respuesta.body.singleResult;
}

const ORDERS_WITH_ITEMS = `
  query OrdersWithItems {
    orders {
      id
      items {
        quantity
        product { id name }
      }
    }
  }
`;

describe("Resolución de pedidos sin N+1", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("3 pedidos con ítems que comparten productos disparan solo 2 consultas (ítems + productos)", async () => {
    vi.mocked(pedidosService.listarConFiltros).mockResolvedValue([
      pedidoDeFixture({ id: 1 }),
      pedidoDeFixture({ id: 2 }),
      pedidoDeFixture({ id: 3 }),
    ]);

    vi.mocked(query).mockImplementation((async (
      sql: string,
      params: unknown[] = [],
    ) => {
      if (sql.includes("FROM pedido_items")) {
        const orderIds = params[0] as number[];
        const todas = [
          {
            id: 1,
            pedido_id: 1,
            producto_id: 5,
            cantidad: 2,
            precio_unitario: 2500,
            producto_nombre: "Espresso Brasil",
          },
          {
            id: 2,
            pedido_id: 2,
            producto_id: 5,
            cantidad: 1,
            precio_unitario: 2500,
            producto_nombre: "Espresso Brasil",
          },
          {
            id: 3,
            pedido_id: 3,
            producto_id: 7,
            cantidad: 3,
            precio_unitario: 3000,
            producto_nombre: "Medialuna",
          },
        ];
        return { rows: todas.filter((i) => orderIds.includes(i.pedido_id)) };
      }
      if (sql.includes("FROM productos")) {
        const ids = params[0] as number[];
        const todos = [
          {
            id: 5,
            tipo: "espresso",
            nombre: "Espresso Brasil",
            tamano: "chico",
            gramos: 18,
            variedad: "Brasil",
            precio_base: 500,
            precio_por_gramo: 111,
            activo: true,
          },
          {
            id: 7,
            tipo: "pasteleria",
            nombre: "Medialuna",
            tamano: null,
            gramos: null,
            variedad: null,
            precio_base: 3000,
            precio_por_gramo: 0,
            activo: true,
          },
        ];
        return { rows: todos.filter((p) => ids.includes(p.id)) };
      }
      return { rows: [] };
    }) as any);

    const respuesta = await ejecutar(ORDERS_WITH_ITEMS, {});

    assert.equal(respuesta.errors, undefined);
    assert.equal(vi.mocked(query).mock.calls.length, 2);
  });
});
