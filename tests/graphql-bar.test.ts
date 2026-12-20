import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import app from "../src/app";
import * as db from "../src/db";
import { configureGraphQL } from "../src/graphql/server";
import * as pedidos from "../src/services/pedidos.service";
import { prepararBase } from "./helpers";
import {
  CAMBIAR_ESTADO,
  codigo,
  cookieDe,
  enviar,
  estadoEnBase,
  insertarPedido,
} from "./helpers/graphql-bar";

process.env.NODE_ENV = "test";

interface Cambio {
  changeOrderStatus: { id: string; status: string };
}

before(async () => {
  await prepararBase();
  await configureGraphQL(app);
});

beforeEach(async () => {
  await db.query("DELETE FROM pedidos");
});

describe("changeOrderStatus", () => {
  test("CA-5: a barista walks an order through PENDING → DELIVERED", async () => {
    const id = await insertarPedido("pendiente");
    const cookie = cookieDe("barista");
    const pasos = [
      ["IN_PREPARATION", "en_preparacion"],
      ["READY", "listo"],
      ["DELIVERED", "entregado"],
    ] as const;

    for (const [status, enBase] of pasos) {
      const cuerpo = await enviar(CAMBIAR_ESTADO, { id: String(id), status }, cookie);
      assert.equal(cuerpo.errors, undefined);
      assert.equal((cuerpo.data as unknown as Cambio).changeOrderStatus.status, status);
      assert.equal(await estadoEnBase(id), enBase);
    }
  });

  test("CA-5: an admin can cancel a pending order", async () => {
    const id = await insertarPedido("pendiente");
    const cuerpo = await enviar(
      CAMBIAR_ESTADO,
      { id: String(id), status: "CANCELLED" },
      cookieDe("admin"),
    );

    assert.equal(cuerpo.errors, undefined);
    assert.equal(await estadoEnBase(id), "cancelado");
  });

  test("CA-2: invalid transitions fail with BAD_USER_INPUT and change nothing", async () => {
    const casos = [
      ["pendiente", "READY"],
      ["listo", "PENDING"],
      ["entregado", "READY"],
      ["en_preparacion", "CANCELLED"],
      ["pendiente", "PENDING"],
    ] as const;

    for (const [inicial, status] of casos) {
      const id = await insertarPedido(inicial);
      const cuerpo = await enviar(CAMBIAR_ESTADO, { id: String(id), status }, cookieDe("barista"));
      assert.equal(codigo(cuerpo), "BAD_USER_INPUT", `${inicial} → ${status}`);
      assert.equal(await estadoEnBase(id), inicial);
    }
  });

  test("CA-6: a missing order fails with NOT_FOUND", async () => {
    const cuerpo = await enviar(
      CAMBIAR_ESTADO,
      { id: "999999", status: "IN_PREPARATION" },
      cookieDe("barista"),
    );
    assert.equal(codigo(cuerpo), "NOT_FOUND");
  });

  test("CA-7: invalid ids fail with BAD_USER_INPUT", async () => {
    for (const id of ["abc", "0", "-5"]) {
      const cuerpo = await enviar(
        CAMBIAR_ESTADO,
        { id, status: "IN_PREPARATION" },
        cookieDe("barista"),
      );
      assert.equal(codigo(cuerpo), "BAD_USER_INPUT", `id ${id}`);
    }
  });

  test("CA-8: a legacy 'abierto' order can be moved to IN_PREPARATION", async () => {
    const id = await insertarPedido("abierto");
    const cuerpo = await enviar(
      CAMBIAR_ESTADO,
      { id: String(id), status: "IN_PREPARATION" },
      cookieDe("barista"),
    );

    assert.equal(cuerpo.errors, undefined);
    assert.equal(await estadoEnBase(id), "en_preparacion");
  });

  test("CA-9: the service refuses to overwrite a state that already changed", async () => {
    const id = await insertarPedido("pendiente");

    const primero = await pedidos.cambiarEstadoSi(id, ["pendiente", "abierto"], "en_preparacion");
    const segundo = await pedidos.cambiarEstadoSi(id, ["pendiente", "abierto"], "cancelado");

    assert.equal(primero?.estado, "en_preparacion");
    assert.equal(segundo, null);
    assert.equal(await estadoEnBase(id), "en_preparacion");
  });

  test("CA-9: two simultaneous changes from PENDING leave exactly one winner", async () => {
    const id = await insertarPedido("pendiente");
    const cookie = cookieDe("barista");

    const [uno, dos] = await Promise.all([
      enviar(CAMBIAR_ESTADO, { id: String(id), status: "IN_PREPARATION" }, cookie),
      enviar(CAMBIAR_ESTADO, { id: String(id), status: "CANCELLED" }, cookie),
    ]);

    const exitos = [uno, dos].filter((c) => c.errors === undefined);
    const fallos = [uno, dos].filter((c) => codigo(c) === "BAD_USER_INPUT");
    assert.equal(exitos.length, 1);
    assert.equal(fallos.length, 1);
  });

  test("CA-12: error messages do not reflect the input", async () => {
    const cuerpo = await enviar(
      CAMBIAR_ESTADO,
      { id: "<script>alert(1)</script>", status: "READY" },
      cookieDe("barista"),
    );

    assert.equal(codigo(cuerpo), "BAD_USER_INPUT");
    assert.ok(!JSON.stringify(cuerpo).includes("<script>"));
  });
});
