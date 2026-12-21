import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ApolloServer } from "@apollo/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { GraphQLContext } from "../../src/graphql/context";
import { createGraphQLLoaders } from "../../src/graphql/loaders";
import { buildResolvers } from "../../src/graphql/resolvers";
import * as catalogoService from "../../src/services/catalogo.service";
import type { ProductoConPrecio } from "../../src/tipos";

vi.mock("../../src/services/catalogo.service");

const schemaPath = path.join(__dirname, "../../src/graphql/schema.graphql");
const typeDefs = fs.readFileSync(schemaPath, "utf8");

function construirContexto(): GraphQLContext {
  return {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    request: {} as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    response: {} as any,
    session: null,
    user: null,
    loaders: createGraphQLLoaders(),
  };
}

async function ejecutar(
  query: string,
  variables: Record<string, unknown> = {},
) {
  const server = new ApolloServer<GraphQLContext>({
    typeDefs,
    resolvers: buildResolvers(false),
  });
  const respuesta = await server.executeOperation(
    { query, variables },
    { contextValue: construirContexto() },
  );
  assert.equal(respuesta.body.kind, "single");
  return respuesta.body.singleResult;
}

function productoDeFixture(
  overrides: Partial<ProductoConPrecio> = {},
): ProductoConPrecio {
  return {
    id: 1,
    nombre: "Espresso Mediano Colombia",
    tipo: "espresso",
    variedad: "Colombia",
    tamano: "Mediano",
    gramos: 27,
    precio_base: 2500,
    precio_por_gramo: 180,
    descripcion: "27 g de café Colombia.",
    activo: true,
    precio: 7360,
    ...overrides,
  };
}

const PRODUCTS_QUERY = `
  query Products($filter: ProductFilter) {
    products(filter: $filter) {
      id
      type
      name
      price
      variety { name description }
    }
  }
`;

const PRODUCT_QUERY = `
  query Product($id: ID!) {
    product(id: $id) {
      id
      name
      variety { name description }
    }
  }
`;

describe("Query.products / Query.product (funcionalidad #2 y #3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("CA-1: caso feliz, sin filtro, mapea tipo y precio", async () => {
    vi.mocked(catalogoService.listar).mockResolvedValue([productoDeFixture()]);

    const resultado = await ejecutar(PRODUCTS_QUERY);

    assert.equal(resultado.errors, undefined);
    assert.deepEqual(JSON.parse(JSON.stringify(resultado.data?.products)), [
      {
        id: "1",
        type: "ESPRESSO",
        name: "Espresso Mediano Colombia",
        price: 7360,
        variety: {
          name: "Colombia",
          description:
            "Acidez media, cuerpo equilibrado, notas cítricas y florales.",
        },
      },
    ]);
  });

  test("CA-2: traduce el filtro type (GraphQL) al tipo de la base", async () => {
    vi.mocked(catalogoService.listar).mockResolvedValue([]);

    await ejecutar(PRODUCTS_QUERY, { filter: { type: "PASTRY" } });

    expect(catalogoService.listar).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "pasteleria" }),
    );
  });

  test("CA-3: traduce el filtro origin (GraphQL) a variedad", async () => {
    vi.mocked(catalogoService.listar).mockResolvedValue([]);

    await ejecutar(PRODUCTS_QUERY, { filter: { origin: "Etiopía" } });

    expect(catalogoService.listar).toHaveBeenCalledWith(
      expect.objectContaining({ variedad: "Etiopía" }),
    );
  });

  test("CA-4: traduce el filtro text (GraphQL) a q", async () => {
    vi.mocked(catalogoService.listar).mockResolvedValue([]);

    await ejecutar(PRODUCTS_QUERY, { filter: { text: "muffin" } });

    expect(catalogoService.listar).toHaveBeenCalledWith(
      expect.objectContaining({ q: "muffin" }),
    );
  });

  test("CA-5: traduce el filtro maxPrice (GraphQL) a precioMax", async () => {
    vi.mocked(catalogoService.listar).mockResolvedValue([]);

    await ejecutar(PRODUCTS_QUERY, { filter: { maxPrice: 5000 } });

    expect(catalogoService.listar).toHaveBeenCalledWith(
      expect.objectContaining({ precioMax: 5000 }),
    );
  });

  test("CA-6: product(id) inexistente devuelve null, no error", async () => {
    vi.mocked(catalogoService.obtener).mockResolvedValue(null);

    const resultado = await ejecutar(PRODUCT_QUERY, { id: "999" });

    assert.equal(resultado.errors, undefined);
    assert.equal(resultado.data?.product, null);
  });

  test("CA-7: Product.variety es null si el producto no tiene variedad", async () => {
    vi.mocked(catalogoService.obtener).mockResolvedValue(
      productoDeFixture({
        variedad: null,
        tamano: null,
        gramos: null,
        precio: 2500,
      }),
    );

    const resultado = await ejecutar(PRODUCT_QUERY, { id: "1" });

    assert.equal(resultado.errors, undefined);
    assert.equal(
      (resultado.data?.product as { variety: unknown } | null)?.variety,
      null,
    );
  });

  test("CA-8: product(id) inválido devuelve BAD_USER_INPUT y no llama al service", async () => {
    const resultado = await ejecutar(PRODUCT_QUERY, { id: "no-es-un-numero" });

    assert.ok(resultado.errors?.[0]);
    assert.equal(resultado.errors[0].extensions?.code, "BAD_USER_INPUT");
    expect(catalogoService.obtener).not.toHaveBeenCalled();
  });

  test("CA-8b: filtro inválido (maxPrice negativo) devuelve BAD_USER_INPUT", async () => {
    const resultado = await ejecutar(PRODUCTS_QUERY, {
      filter: { maxPrice: -5 },
    });

    assert.ok(resultado.errors?.[0]);
    assert.equal(resultado.errors[0].extensions?.code, "BAD_USER_INPUT");
    expect(catalogoService.listar).not.toHaveBeenCalled();
  });
});
