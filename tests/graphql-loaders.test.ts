import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import * as db from "../src/db";
import { createGraphQLLoaders } from "../src/graphql/loaders";
import { prepararBase } from "./helpers";

const MARCA = "__loaders__";
const sentQueries: string[] = [];
const originalPoolQuery = db.pool.query;

function contarConsultas(fragmento: string): number {
  return sentQueries.filter((text) => text.includes(fragmento)).length;
}

function sinErrores<T>(resultado: ReadonlyArray<T | Error>): T[] {
  return resultado.map((valor) => {
    assert.ok(!(valor instanceof Error));
    return valor;
  });
}

function contarPool(): void {
  const poolQuery = db.pool.query.bind(db.pool) as unknown as (
    text: string,
    values?: unknown[],
  ) => Promise<unknown>;

  db.pool.query = (async (text: unknown, values?: unknown[]) => {
    sentQueries.push(String(text));
    return poolQuery(String(text), values);
  }) as unknown as typeof db.pool.query;
}

before(async () => {
  await prepararBase();
  await db.query("DELETE FROM pedidos WHERE cliente = $1", [MARCA]);
  contarPool();
});

describe("GraphQL data loaders", () => {
  after(async () => {
    db.pool.query = originalPoolQuery;
    await db.query("DELETE FROM pedidos WHERE cliente = $1", [MARCA]);
  });

  test("productsById loads many products in one query", async () => {
    const { rows } = await db.query<{ id: number }>(
      "SELECT id FROM productos WHERE activo = TRUE ORDER BY id LIMIT 3",
    );
    const ids = rows.map((producto) => producto.id);

    const loaders = createGraphQLLoaders();
    const consultasAntes = contarConsultas("FROM productos");
    const loaded = await loaders.productsById.loadMany(ids);
    const consultasDespues = contarConsultas("FROM productos");

    assert.equal(consultasDespues - consultasAntes, 1);
    assert.equal(loaded.length, ids.length);
    assert.ok(loaded.every((producto) => producto !== null));
  });

  test("itemsByOrderId loads items for many orders in one query", async () => {
    const { rows: pedidos } = await db.query<{ id: number }>(
      "INSERT INTO pedidos (cliente) VALUES ($1), ($1) RETURNING id",
      [MARCA],
    );
    const { rows: productos } = await db.query<{ id: number }>(
      "SELECT id FROM productos WHERE activo = TRUE ORDER BY id LIMIT 1",
    );

    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, 2, 100), ($3, $2, 3, 100)`,
      [pedidos[0].id, productos[0].id, pedidos[1].id],
    );

    const ids = pedidos.map((pedido) => pedido.id);
    const loaders = createGraphQLLoaders();
    const consultasAntes = contarConsultas("FROM pedido_items");
    const grupos = sinErrores(await loaders.itemsByOrderId.loadMany(ids));
    const consultasDespues = contarConsultas("FROM pedido_items");

    assert.equal(consultasDespues - consultasAntes, 1);
    assert.deepEqual(grupos.map((items) => items.length), [1, 1]);
  });

  test("tablesById loads many tables in one query", async () => {
    const { rows } = await db.query<{ id: number; numero: number }>(
      "SELECT id, numero FROM mesas ORDER BY numero LIMIT 3",
    );
    const ids = rows.map((mesa) => mesa.id);

    const loaders = createGraphQLLoaders();
    const consultasAntes = contarConsultas("FROM mesas");
    const tables = sinErrores(await loaders.tablesById.loadMany(ids));
    const consultasDespues = contarConsultas("FROM mesas");

    assert.equal(consultasDespues - consultasAntes, 1);
    assert.deepEqual(
      tables.map((table) => (table === null ? null : table.numero)),
      rows.map((mesa) => mesa.numero),
    );
  });

  test("tablesById returns null for a missing table", async () => {
    const loaders = createGraphQLLoaders();
    const table = await loaders.tablesById.load(999999);
    assert.equal(table, null);
  });

  test("ordersByTableId groups orders per table in one query", async () => {
    const { rows: mesas } = await db.query<{ id: number }>(
      "SELECT id FROM mesas ORDER BY numero LIMIT 2",
    );
    const [mesaUno, mesaDos] = mesas;

    await db.query(
      `INSERT INTO pedidos (mesa_id, cliente)
       VALUES ($1, $2), ($1, $2), ($3, $2)`,
      [mesaUno.id, MARCA, mesaDos.id],
    );

    const loaders = createGraphQLLoaders();
    const consultasAntes = contarConsultas("FROM pedidos");
    const grupos = sinErrores(
      await loaders.ordersByTableId.loadMany([mesaUno.id, mesaDos.id]),
    );
    const consultasDespues = contarConsultas("FROM pedidos");

    assert.equal(consultasDespues - consultasAntes, 1);
    assert.deepEqual(
      grupos.map((grupo) => grupo.map((pedido) => pedido.mesa_id)),
      [
        [mesaUno.id, mesaUno.id],
        [mesaDos.id],
      ],
    );
  });
});