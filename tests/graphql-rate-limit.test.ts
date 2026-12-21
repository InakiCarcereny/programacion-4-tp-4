import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import request from "supertest";

import { prepararBase } from "./helpers";
import { app, consultarHTTP, montarGraphQL } from "./helpers/graphql-helpers";
import {
  borrarUsuariosPrueba,
  crearUsuarioPrueba,
} from "./helpers/graphql-users";
import { reiniciarIntentos } from "../src/middleware/limite-login";

const LOGIN = `
  mutation Login($username: String!, $password: String!) {
    login(username: $username, password: $password) {
      id
    }
  }
`;

const PREFIJO = "gqllimite_";
const CLAVE = "Gql_Clave_2024!";
const USUARIO = `${PREFIJO}barista`;

function loginFallido(): Promise<request.Response> {
  return consultarHTTP(request.agent(app), LOGIN, {
    username: USUARIO,
    password: "clave-incorrecta",
  });
}

function loginCorrecto(): Promise<request.Response> {
  return consultarHTTP(request.agent(app), LOGIN, {
    username: USUARIO,
    password: CLAVE,
  });
}

before(async () => {
  await prepararBase();
  await montarGraphQL();
  await crearUsuarioPrueba(USUARIO, CLAVE, "barista");
});

beforeEach(() => {
  reiniciarIntentos();
});

describe("GraphQL límite de intentos de login", () => {
  after(async () => {
    await borrarUsuariosPrueba(PREFIJO);
  });

  test("CA-10: el sexto intento tras cinco fallos devuelve TOO_MANY_REQUESTS aun con la clave correcta", async () => {
    for (let i = 0; i < 5; i += 1) {
      const res = await loginFallido();
      assert.equal(res.body.errors[0].extensions.code, "UNAUTHENTICATED");
    }

    const bloqueado = await loginCorrecto();

    assert.equal(bloqueado.body.errors[0].extensions.code, "TOO_MANY_REQUESTS");
    assert.equal(bloqueado.body.data, null);
  });

  test("CA-11: diez login con alias en una petición cuentan un solo intento ejecutado", async () => {
    const aliases = Array.from(
      { length: 10 },
      (_, i) =>
        `intento${i}: login(username: "${USUARIO}", password: "mala${i}") { id }`,
    ).join("\n");
    const operacion = `mutation LoginConAlias { ${aliases} }`;

    const primera = await consultarHTTP(request.agent(app), operacion);
    assert.equal(primera.status, 200);
    assert.equal(primera.body.errors[0].extensions.code, "UNAUTHENTICATED");
    assert.equal(primera.body.errors.length, 1);

    // Un solo fallo contado: quedan 4 intentos antes del bloqueo.
    for (let i = 0; i < 4; i += 1) {
      const res = await loginFallido();
      assert.equal(res.body.errors[0].extensions.code, "UNAUTHENTICATED");
    }
    const bloqueado = await loginFallido();
    assert.equal(bloqueado.body.errors[0].extensions.code, "TOO_MANY_REQUESTS");
  });

  test("CA-11: con el límite agotado, la petición con alias devuelve TOO_MANY_REQUESTS", async () => {
    for (let i = 0; i < 5; i += 1) {
      await loginFallido();
    }
    const aliases = Array.from(
      { length: 10 },
      (_, i) =>
        `intento${i}: login(username: "${USUARIO}", password: "${CLAVE}") { id }`,
    ).join("\n");

    const res = await consultarHTTP(
      request.agent(app),
      `mutation LoginConAlias { ${aliases} }`,
    );

    assert.equal(res.body.errors[0].extensions.code, "TOO_MANY_REQUESTS");
    assert.equal(res.body.data, null);
  });

  test("CA-12: los login exitosos no consumen el límite", async () => {
    for (let i = 0; i < 8; i += 1) {
      const res = await loginCorrecto();
      assert.equal(res.body.errors, undefined);
    }

    const fallo = await loginFallido();
    assert.equal(fallo.body.errors[0].extensions.code, "UNAUTHENTICATED");
  });
});
