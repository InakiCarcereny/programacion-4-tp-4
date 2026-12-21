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

const PREFIJO = "gqlconexion_";

const PROBAR = `
  mutation ProbarConexion($host: String!) {
    testConnection(host: $host)
  }
`;

let admin: UsuarioPrueba;

before(async () => {
  await prepararBase();
  await montarGraphQL();
  admin = await crearUsuarioPrueba(`${PREFIJO}admin`, "Gql_Clave_2024!", "admin");
});

describe("GraphQL testConnection", () => {
  after(async () => {
    await borrarUsuariosPrueba(PREFIJO);
  });

  test("CA-11: un host de la lista blanca devuelve un booleano", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), PROBAR, {
      host: "localhost",
    });

    assert.equal(res.body.errors, undefined);
    assert.equal(typeof res.body.data.testConnection, "boolean");
  });

  for (const host of ["example.com", "8.8.8.8", "intranet"]) {
    test(`CA-12: ${host} está fuera de la lista blanca y devuelve FORBIDDEN`, async () => {
      const res = await consultarComo(cookieDeUsuario(admin), PROBAR, { host });

      assert.equal(codigoDeError(res), "FORBIDDEN");
    });
  }

  for (const host of [
    "127.0.0.1; echo INYECCION_DETECTADA",
    "127.0.0.1 && id",
    "$(id)",
    "`id`",
    "a b",
    "-c",
    "localhost|id",
    "localhost\nid",
    "",
    "a".repeat(254),
  ]) {
    test(`CA-13: el host ${JSON.stringify(host.slice(0, 30))} devuelve BAD_USER_INPUT`, async () => {
      const res = await consultarComo(cookieDeUsuario(admin), PROBAR, { host });

      assert.equal(codigoDeError(res), "BAD_USER_INPUT");
      assert.ok(!/INYECCION_DETECTADA|uid=/.test(JSON.stringify(res.body)));
    });
  }

  test("CA-14: la respuesta es solo un booleano, sin salida del comando", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), PROBAR, {
      host: "127.0.0.1",
    });

    assert.deepEqual(Object.keys(res.body.data), ["testConnection"]);
    assert.ok(!/ping|bytes from|ttl=|stack/i.test(JSON.stringify(res.body)));
  });
});
