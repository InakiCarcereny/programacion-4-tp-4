import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { beforeEach, describe, test } from "vitest";

type Variables = Record<string, unknown>;

interface Llamada {
  operacion: string;
  variables: Variables | undefined;
}

interface Accion {
  texto: string;
  status: string;
}

interface OperacionesBarra {
  COLA_BARRA: string;
  CAMBIAR_ESTADO: string;
  INTERVALO_REFRESCO_MS: number;
  consultarCola: () => Promise<{ pendientes: unknown[]; enPreparacion: unknown[] }>;
  cambiarEstado: (id: string, status: string) => Promise<unknown>;
  accionesDeEstado: (status: string) => Accion[];
}

const base = path.join(__dirname, "../../src/public");
const rutaOps = path.join(base, "js/operations/bar.js");
const rutaBarra = path.join(base, "js/barra.js");
const rutaHtml = path.join(base, "barra.html");

let llamadas: Llamada[];
let respuesta: () => Promise<Record<string, unknown>>;

function cargarModulo(): OperacionesBarra {
  llamadas = [];
  const contexto: Record<string, unknown> = {
    consultar: (operacion: string, variables?: Variables) => {
      llamadas.push({ operacion, variables });
      return respuesta();
    },
  };
  vm.createContext(contexto);
  vm.runInContext(fs.readFileSync(rutaOps, "utf8"), contexto);
  return contexto.OperacionesBarra as OperacionesBarra;
}

function plano(valor: unknown): unknown {
  return JSON.parse(JSON.stringify(valor));
}

beforeEach(() => {
  respuesta = async () => ({});
});

describe("operations/bar.js", () => {
  test("CA-1: the queue is one named query with pending and in-preparation orders", async () => {
    const ops = cargarModulo();
    assert.match(ops.COLA_BARRA, /^\s*query ColaBarra\b/);
    assert.match(ops.COLA_BARRA, /orders\(status: PENDING\)/);
    assert.match(ops.COLA_BARRA, /orders\(status: IN_PREPARATION\)/);

    respuesta = async () => ({ pendientes: [{ id: "1" }], enPreparacion: [] });
    const cola = await ops.consultarCola();
    assert.equal(llamadas.length, 1);
    assert.equal(llamadas[0].operacion, ops.COLA_BARRA);
    assert.equal(cola.pendientes.length, 1);
  });

  test("CA-1: it does not ask for fields the screen does not show", () => {
    const ops = cargarModulo();
    assert.ok(!/\btotal\b/.test(ops.COLA_BARRA));
    assert.ok(!/\bprice\b/.test(ops.COLA_BARRA));
    assert.ok(!/\bsubtotal\b/.test(ops.COLA_BARRA));
  });

  test("consultarCola returns empty lists when the server sends none", async () => {
    const ops = cargarModulo();
    respuesta = async () => ({});
    const cola = await ops.consultarCola();
    assert.deepEqual(plano(cola), { pendientes: [], enPreparacion: [] });
  });

  test("CA-2: the id and the status travel only as variables", async () => {
    const ops = cargarModulo();
    respuesta = async () => ({ changeOrderStatus: { id: "7", status: "READY" } });

    await ops.cambiarEstado("7", "READY");

    assert.equal(llamadas[0].operacion, ops.CAMBIAR_ESTADO);
    assert.match(ops.CAMBIAR_ESTADO, /mutation CambiarEstado\(\$id: ID!, \$status: OrderStatus!\)/);
    assert.deepEqual(plano(llamadas[0].variables), { id: "7", status: "READY" });
  });

  test("CA-3: a PENDING order can be prepared or cancelled", () => {
    const acciones = cargarModulo().accionesDeEstado("PENDING");
    assert.deepEqual(
      acciones.map((a) => [a.texto, a.status]),
      [
        ["Preparar", "IN_PREPARATION"],
        ["Cancelar", "CANCELLED"],
      ],
    );
  });

  test("CA-4: an IN_PREPARATION order can be marked ready", () => {
    const acciones = cargarModulo().accionesDeEstado("IN_PREPARATION");
    assert.deepEqual(
      acciones.map((a) => [a.texto, a.status]),
      [["Marcar listo", "READY"]],
    );
  });

  test("CA-5: other statuses offer no actions", () => {
    const ops = cargarModulo();
    for (const status of ["READY", "DELIVERED", "CANCELLED", "otro"]) {
      assert.equal(ops.accionesDeEstado(status).length, 0, status);
    }
  });

  test("CA-6: the refresh interval is 10 seconds and barra.js uses it", () => {
    assert.equal(cargarModulo().INTERVALO_REFRESCO_MS, 10000);
    const fuente = fs.readFileSync(rutaBarra, "utf8");
    assert.match(fuente, /setInterval\([^)]*INTERVALO_REFRESCO_MS/s);
  });

  test("CA-7: GraphQL errors reach the caller with their original message", async () => {
    const ops = cargarModulo();
    respuesta = async () => {
      throw new Error("No tenés permiso para hacer esto.");
    };
    await assert.rejects(() => ops.cambiarEstado("1", "READY"), {
      message: "No tenés permiso para hacer esto.",
    });
  });

  test("CA-8: neither file uses innerHTML or fetch", () => {
    for (const ruta of [rutaOps, rutaBarra]) {
      const fuente = fs.readFileSync(ruta, "utf8");
      assert.ok(!/innerHTML/.test(fuente), ruta);
      assert.ok(!/fetch\s*\(/.test(fuente), ruta);
    }
  });
});

describe("barra.html", () => {
  test("CA-9: loads the three scripts in order and has no inline scripts", () => {
    const html = fs.readFileSync(rutaHtml, "utf8");
    const orden = ["/js/graphql.js", "/js/operations/bar.js", "/js/barra.js"].map((s) =>
      html.indexOf(`src="${s}"`),
    );
    assert.ok(orden.every((i) => i >= 0), "faltan scripts");
    assert.deepEqual(orden, [...orden].sort((a, b) => a - b));
    assert.ok(!/<script(?![^>]*\bsrc=)/i.test(html), "no debe haber scripts en línea");
  });
});
