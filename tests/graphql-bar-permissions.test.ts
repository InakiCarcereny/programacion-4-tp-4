import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import app from "../src/app";
import * as db from "../src/db";
import { barResolvers } from "../src/graphql/resolvers/bar";
import { configureGraphQL } from "../src/graphql/server";
import { prepararBase } from "./helpers";
import {
  CAMBIAR_ESTADO,
  codigo,
  contextoDe,
  cookieDe,
  enviar,
  estadoEnBase,
  idDeMesa,
  insertarPedido,
} from "./helpers/graphql-bar";

process.env.NODE_ENV = "test";

before(async () => {
  await prepararBase();
  await configureGraphQL(app);
});

beforeEach(async () => {
  await db.query("DELETE FROM pedidos");
});

describe("changeOrderStatus permissions", () => {
  test("CA-3: an anonymous user gets UNAUTHENTICATED and nothing changes", async () => {
    const id = await insertarPedido("pendiente");
    const cuerpo = await enviar(CAMBIAR_ESTADO, { id: String(id), status: "IN_PREPARATION" });

    assert.equal(codigo(cuerpo), "UNAUTHENTICATED");
    assert.equal(await estadoEnBase(id), "pendiente");
  });

  test("CA-4: customers and waiters get FORBIDDEN and nothing changes", async () => {
    for (const rol of ["cliente", "mozo"] as const) {
      const id = await insertarPedido("pendiente");
      const cuerpo = await enviar(
        CAMBIAR_ESTADO,
        { id: String(id), status: "IN_PREPARATION" },
        cookieDe(rol),
      );

      assert.equal(codigo(cuerpo), "FORBIDDEN", `rol ${rol}`);
      assert.equal(await estadoEnBase(id), "pendiente");
    }
  });

  test("CA-5: barista and admin are allowed", async () => {
    for (const rol of ["barista", "admin"] as const) {
      const id = await insertarPedido("pendiente");
      const cuerpo = await enviar(
        CAMBIAR_ESTADO,
        { id: String(id), status: "IN_PREPARATION" },
        cookieDe(rol),
      );

      assert.equal(cuerpo.errors, undefined, `rol ${rol}`);
    }
  });
});

describe("Table.orders permissions (falla 30)", () => {
  async function consultarComo(rol: "cliente" | "mozo" | "barista" | "admin" | null) {
    const resolver = barResolvers.Table?.orders;
    assert.equal(typeof resolver, "function");
    if (typeof resolver !== "function") return null;
    const padre = { id: String(await idDeMesa(1)), number: 1 };
    return resolver(padre as never, { status: null } as never, contextoDe(rol), {} as never);
  }

  test("CA-11: an anonymous user gets UNAUTHENTICATED", async () => {
    await assert.rejects(() => consultarComo(null), (error: unknown) => {
      return (error as { extensions?: { code?: string } }).extensions?.code === "UNAUTHENTICATED";
    });
  });

  test("CA-11: a customer gets FORBIDDEN", async () => {
    await assert.rejects(() => consultarComo("cliente"), (error: unknown) => {
      return (error as { extensions?: { code?: string } }).extensions?.code === "FORBIDDEN";
    });
  });

  test("CA-11: barista, waiter and admin can read the table orders", async () => {
    await insertarPedido("pendiente", 1);
    for (const rol of ["barista", "mozo", "admin"] as const) {
      const resultado = await consultarComo(rol);
      assert.ok(Array.isArray(resultado), `rol ${rol}`);
    }
  });
});
