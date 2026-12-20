import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import app from "../src/app";
import * as db from "../src/db";
import { barResolvers } from "../src/graphql/resolvers/bar";
import { configureGraphQL } from "../src/graphql/server";
import type { Rol } from "../src/tipos";
import { prepararBase } from "./helpers";
import { contextoDe, idDeMesa, insertarPedido } from "./helpers/graphql-bar";

process.env.NODE_ENV = "test";

interface PedidoDeCola {
  id: string;
  status: string;
}

async function pedidosDeMesa(
  numero: number,
  rol: Rol,
  status?: string,
): Promise<PedidoDeCola[]> {
  const resolver = barResolvers.Table?.orders;
  assert.equal(typeof resolver, "function", "Table.orders debe ser un resolver");
  if (typeof resolver !== "function") return [];

  const padre = { id: String(await idDeMesa(numero)), number: numero };
  const resultado = await resolver(
    padre as never,
    { status: status ?? null } as never,
    contextoDe(rol),
    {} as never,
  );
  return resultado as unknown as PedidoDeCola[];
}

before(async () => {
  await prepararBase();
  await configureGraphQL(app);
});

beforeEach(async () => {
  await db.query("DELETE FROM pedidos");
});

describe("Table.orders", () => {
  test("CA-10: filters the orders of a table by status", async () => {
    await insertarPedido("pendiente", 3);
    await insertarPedido("en_preparacion", 3);
    await insertarPedido("listo", 3);
    await insertarPedido("pendiente", 4);

    const pendientes = await pedidosDeMesa(3, "barista", "PENDING");
    assert.equal(pendientes.length, 1);
    assert.equal(pendientes[0].status, "PENDING");

    const enCurso = await pedidosDeMesa(3, "barista", "IN_PREPARATION");
    assert.equal(enCurso.length, 1);
  });

  test("CA-10: without a status it returns every order of the table, newest first", async () => {
    const a = await insertarPedido("pendiente", 5);
    const b = await insertarPedido("listo", 5);

    const todos = await pedidosDeMesa(5, "mozo");
    assert.deepEqual(
      todos.map((p) => p.id),
      [String(b), String(a)],
    );
  });

  test("CA-8: a legacy 'abierto' order shows up as PENDING", async () => {
    await insertarPedido("abierto", 6);
    const pendientes = await pedidosDeMesa(6, "barista", "PENDING");
    assert.equal(pendientes.length, 1);
  });

  test("CA-10: returns at most 50 orders", async () => {
    await db.query(
      `INSERT INTO pedidos (mesa_id, cliente, estado, total)
       SELECT (SELECT id FROM mesas WHERE numero = 7), 'bot', 'pendiente', 100
       FROM generate_series(1, 55)`,
    );
    const todos = await pedidosDeMesa(7, "admin");
    assert.equal(todos.length, 50);
  });
});
