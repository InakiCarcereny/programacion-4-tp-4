import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { prepararBase } from "./helpers";
import { montarGraphQL } from "./helpers/graphql-helpers";
import {
  codigoDeError,
  consultarComo,
  cookieDeUsuario,
} from "./helpers/graphql-admin";
import {
  borrarUsuariosPrueba,
  crearUsuarioPrueba,
  type UsuarioPrueba,
} from "./helpers/graphql-users";
import * as db from "../src/db";

const PREFIJO = "gqlreporte_";
const MARCA = "__gqlreporte__";

const REPORTE = `
  query Reporte($from: String, $to: String) {
    originReport(from: $from, to: $to) {
      origin
      units
      revenue
    }
  }
`;

interface Fila {
  origin: string;
  units: number;
  revenue: number;
}

let admin: UsuarioPrueba;

async function productoDe(variedad: string | null): Promise<number> {
  const { rows } = await db.query<{ id: number }>(
    variedad === null
      ? "SELECT id FROM productos WHERE variedad IS NULL ORDER BY id LIMIT 1"
      : "SELECT id FROM productos WHERE variedad = $1 ORDER BY id LIMIT 1",
    variedad === null ? [] : [variedad],
  );
  return rows[0].id;
}

async function crearPedido(
  fecha: string,
  estado: string,
  items: { producto: number; cantidad: number; precio: number }[],
): Promise<void> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO pedidos (cliente, estado, total, creado_en)
     VALUES ($1, $2, 0, $3::timestamptz) RETURNING id`,
    [MARCA, estado, fecha],
  );
  for (const item of items) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [rows[0].id, item.producto, item.cantidad, item.precio],
    );
  }
}

before(async () => {
  await prepararBase();
  await montarGraphQL();
  admin = await crearUsuarioPrueba(`${PREFIJO}admin`, "Gql_Clave_2024!", "admin");

  const colombia = await productoDe("Colombia");
  const brasil = await productoDe("Brasil");
  const etiopia = await productoDe("Etiopía");
  const pasteleria = await productoDe(null);

  await crearPedido("2001-03-10T12:00:00Z", "pendiente", [
    { producto: colombia, cantidad: 2, precio: 1000 },
    { producto: brasil, cantidad: 1, precio: 500 },
    { producto: pasteleria, cantidad: 4, precio: 300 },
  ]);
  await crearPedido("2001-03-10T18:00:00Z", "cancelado", [
    { producto: etiopia, cantidad: 9, precio: 700 },
  ]);
  await crearPedido("2001-03-11T09:00:00Z", "entregado", [
    { producto: colombia, cantidad: 1, precio: 1000 },
  ]);
});

describe("GraphQL originReport", () => {
  after(async () => {
    await db.query("DELETE FROM pedidos WHERE cliente = $1", [MARCA]);
    await borrarUsuariosPrueba(PREFIJO);
  });

  test("CA-7: sin filtros devuelve una fila por origen con enteros", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), REPORTE);

    assert.equal(res.body.errors, undefined);
    const filas = res.body.data.originReport as Fila[];
    assert.ok(filas.length > 0);
    for (const fila of filas) {
      assert.equal(typeof fila.origin, "string");
      assert.ok(fila.origin.length > 0);
      assert.ok(Number.isInteger(fila.units));
      assert.ok(Number.isInteger(fila.revenue));
    }
    const origenes = filas.map((f) => f.origin);
    assert.equal(new Set(origenes).size, origenes.length);
  });

  test("CA-7: no cuenta pedidos cancelados ni productos sin origen", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), REPORTE, {
      from: "2001-03-10",
      to: "2001-03-10",
    });

    const filas = res.body.data.originReport as Fila[];
    assert.deepEqual(
      filas.map((f) => f.origin).sort(),
      ["Brasil", "Colombia"],
    );
  });

  test("CA-8: el rango incluye el día `to` completo y suma unidades y facturación", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), REPORTE, {
      from: "2001-03-10",
      to: "2001-03-10",
    });

    const filas = res.body.data.originReport as Fila[];
    const colombia = filas.find((f) => f.origin === "Colombia");
    const brasil = filas.find((f) => f.origin === "Brasil");
    assert.deepEqual(colombia, { origin: "Colombia", units: 2, revenue: 2000 });
    assert.deepEqual(brasil, { origin: "Brasil", units: 1, revenue: 500 });
  });

  test("CA-8: un rango de dos días suma ambos pedidos", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), REPORTE, {
      from: "2001-03-10",
      to: "2001-03-11",
    });

    const colombia = (res.body.data.originReport as Fila[]).find(
      (f) => f.origin === "Colombia",
    );
    assert.deepEqual(colombia, { origin: "Colombia", units: 3, revenue: 3000 });
  });

  test("CA-8: solo `from` descarta lo anterior", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), REPORTE, {
      from: "2001-03-11",
      to: "2001-03-11",
    });

    const filas = res.body.data.originReport as Fila[];
    assert.deepEqual(filas, [{ origin: "Colombia", units: 1, revenue: 1000 }]);
  });

  for (const [nombre, variables] of [
    ["fecha inexistente", { from: "2024-13-45" }],
    ["texto que no es fecha", { to: "ayer" }],
    ["día imposible", { from: "2023-02-30" }],
    ["from posterior a to", { from: "2024-05-02", to: "2024-05-01" }],
  ] as const) {
    test(`CA-9: ${nombre} devuelve BAD_USER_INPUT`, async () => {
      const res = await consultarComo(cookieDeUsuario(admin), REPORTE, variables);

      assert.equal(codigoDeError(res), "BAD_USER_INPUT");
    });
  }

  test("CA-10: una entrada con SQL no filtra detalles de la base", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), REPORTE, {
      from: "1' OR '1'='1",
    });

    assert.equal(codigoDeError(res), "BAD_USER_INPUT");
    assert.ok(!/sql|syntax|postgres|pg_|select/i.test(JSON.stringify(res.body)));
  });

  test("CA-10: la misma entrada en el texto de la consulta no inyecta SQL", async () => {
    const res = await consultarComo(
      cookieDeUsuario(admin),
      `query Reporte { originReport(from: "2001-03-10' OR '1'='1") { origin } }`,
    );

    assert.equal(codigoDeError(res), "BAD_USER_INPUT");
  });
});
