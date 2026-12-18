import assert from "node:assert/strict";
import { beforeEach, describe, test } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { fileURLToPath } from "node:url";



interface LlamadaFetch {
  url: unknown;
  opciones: RequestInit | undefined;
}

interface Cliente {
  consultar: (
    operacion: string,
    variables?: Record<string, unknown>,
  ) => Promise<Record<string, unknown>>;
}

const rutaScript = path.join(__dirname, "../../src/public/js/graphql.js");

let llamadas: LlamadaFetch[];
let estadoRespuesta: {
  ok: boolean;
  status: number;
  body: unknown;
  jsonFalla: boolean;
  fallaRed: boolean;
};

function cargarCliente(): Cliente {
  llamadas = [];

  const contexto: Record<string, unknown> = {};
  contexto.fetch = async (url: unknown, opciones?: RequestInit) => {
    llamadas.push({ url, opciones });

    if (estadoRespuesta.fallaRed) {
      throw new Error("network down");
    }

    return {
      ok: estadoRespuesta.ok,
      status: estadoRespuesta.status,
      json: async () => {
        if (estadoRespuesta.jsonFalla) {
          throw new Error("not json");
        }
        return estadoRespuesta.body;
      },
    } as unknown as Response;
  };

  vm.runInNewContext(fs.readFileSync(rutaScript, "utf8"), contexto, {
    filename: "graphql.js",
  });

  return contexto as unknown as Cliente;
}

beforeEach(() => {
  estadoRespuesta = {
    ok: true,
    status: 200,
    body: null,
    jsonFalla: false,
    fallaRed: false,
  };
});

describe("GraphQL browser client", () => {
  test("sends a POST to /graphql with the operation and variables", async () => {
    const cliente = cargarCliente();
    estadoRespuesta.body = { data: { yo: null } };

    await cliente.consultar("query Yo { yo { id } }", { nada: 1 });

    assert.equal(llamadas.length, 1);
    assert.equal(String(llamadas[0].url), "/graphql");

    const opciones = llamadas[0].opciones;
    assert.ok(opciones);
    assert.equal(opciones.method, "POST");
    assert.equal(opciones.credentials, "include");
    assert.equal(
      (opciones.headers as Record<string, string>)["Content-Type"],
      "application/json",
    );

    const cuerpo = JSON.parse(opciones.body as string);
    assert.equal(cuerpo.query, "query Yo { yo { id } }");
    assert.deepEqual(cuerpo.variables, { nada: 1 });
  });

  test("returns the data on success", async () => {
    const cliente = cargarCliente();
    estadoRespuesta.body = { data: { products: [{ id: "1" }] } };

    const data = await cliente.consultar("query Productos { products { id } }");

    assert.deepEqual(data, { products: [{ id: "1" }] });
  });

  test("throws the server message when errors come with HTTP 200", async () => {
    const cliente = cargarCliente();
    estadoRespuesta.body = {
      data: null,
      errors: [
        {
          message: "Necesitás iniciar sesión.",
          extensions: { code: "UNAUTHENTICATED" },
        },
      ],
    };

    await assert.rejects(
      () => cliente.consultar("query Yo { yo { id } }"),
      /Necesitás iniciar sesión./,
    );
  });

  test("throws a generic message when the connection fails", async () => {
    const cliente = cargarCliente();
    estadoRespuesta.fallaRed = true;

    await assert.rejects(
      () => cliente.consultar("query Yo { yo { id } }"),
      /No se pudo conectar con el servidor./,
    );
  });

  test("throws a generic message on an HTTP error without a GraphQL body", async () => {
    const cliente = cargarCliente();
    estadoRespuesta.ok = false;
    estadoRespuesta.status = 413;
    estadoRespuesta.jsonFalla = true;

    await assert.rejects(
      () => cliente.consultar("query Yo { yo { id } }"),
      /La operación no pudo completarse./,
    );
  });

  test("keeps user values in variables, never inside the operation text", async () => {
    const cliente = cargarCliente();
    estadoRespuesta.body = { data: { ok: true } };

    const operacion =
      "query Productos($texto: String) { products(filter: { texto: $texto }) { id } }";
    const variables = { texto: '" } hack { ' };

    await cliente.consultar(operacion, variables);

    const cuerpo = JSON.parse(llamadas[0].opciones?.body as string);
    assert.equal(cuerpo.query, operacion);
    assert.deepEqual(cuerpo.variables, variables);
  });
});