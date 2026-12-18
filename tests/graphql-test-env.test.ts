import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import request from "supertest";

import * as db from "../src/db";
import app from "../src/app";
import { configureGraphQL } from "../src/graphql/server";
import { prepararBase } from "./helpers";

process.env.NODE_ENV = "test";

const RESET = `
  mutation Resetear {
    resetear
  }
`;

const SEMBRAR = `
  mutation Sembrar {
    sembrar {
      pedidos
      resenas
    }
  }
`;

interface RespuestaSembrar {
  data: {
    sembrar: {
      pedidos: number;
      resenas: number;
    };
  } | null;
  errors?: { message: string; extensions?: { code?: string } }[];
}

before(async () => {
  await prepararBase();
  await configureGraphQL(app);
});

after(async () => {
  await db.pool.end();
});

describe("GraphQL test environment", () => {
  test("resetear removes all orders and reviews", async () => {
    await db.query(
      `INSERT INTO pedidos (cliente) VALUES ('__env__'), ('__env__')`,
    );
    await db.query(
      `INSERT INTO comentarios (autor, texto, calificacion) VALUES ('__env__', 'x', 5)`,
    );

    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: RESET });

    assert.equal(response.status, 200);
    assert.ok(!("errors" in response.body));
    assert.equal(response.body.data.resetear, true);

    const { rows: pedidos } = await db.query(
      "SELECT COUNT(*)::int AS total FROM pedidos",
    );
    const { rows: resenas } = await db.query(
      "SELECT COUNT(*)::int AS total FROM comentarios",
    );

    assert.equal(pedidos[0].total, 0);
    assert.equal(resenas[0].total, 0);
  });

  test("sembrar loads a known dataset", async () => {
    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: SEMBRAR });

    assert.equal(response.status, 200);

    const body = response.body as RespuestaSembrar;
    assert.ok(!body.errors, body.errors?.[0]?.message);
    assert.ok(body.data);
    assert.ok((body.data.sembrar.pedidos ?? 0) > 0);
    assert.ok((body.data.sembrar.resenas ?? 0) > 0);

    const { rows: estados } = await db.query<{ estado: string; total: number }>(
      `SELECT estado, COUNT(*)::int AS total FROM pedidos GROUP BY estado ORDER BY estado`,
    );
    const porEstado = new Map(estados.map((row) => [row.estado, row.total]));

    assert.ok((porEstado.get("pendiente") ?? 0) >= 1);
    assert.ok((porEstado.get("en_preparacion") ?? 0) >= 1);
    assert.ok((porEstado.get("listo") ?? 0) >= 1);

    const { rows: mesas } = await db.query<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM mesas",
    );
    assert.ok(mesas[0].total >= 10);
  });

  test("resetear leaves products, users and tables intact", async () => {
    await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: RESET });

    const { rows: productos } = await db.query<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM productos WHERE activo = TRUE",
    );
    const { rows: usuarios } = await db.query<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM usuarios",
    );
    const { rows: mesas } = await db.query<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM mesas",
    );

    assert.ok(productos[0].total >= 20);
    assert.ok(usuarios[0].total >= 5);
    assert.ok(mesas[0].total >= 10);
  });
});