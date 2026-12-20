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
      username
      role
    }
  }
`;

const CURRENT_USER = `
  query CurrentUser {
    currentUser {
      id
      username
      role
    }
  }
`;

const PREFIJO = "gqlauth_";
const CLAVE = "Gql_Clave_2024!";

before(async () => {
  await prepararBase();
  await montarGraphQL();
  await crearUsuarioPrueba(`${PREFIJO}barista`, CLAVE, "barista");
  await crearUsuarioPrueba(`${PREFIJO}mozo`, CLAVE, "mozo");
});

beforeEach(() => {
  reiniciarIntentos();
});

describe("GraphQL login", () => {
  test("CA-1: login correcto devuelve el usuario y emite la cookie de sesión", async () => {
    const agente = request.agent(app);
    const res = await consultarHTTP(agente, LOGIN, {
      username: `${PREFIJO}barista`,
      password: CLAVE,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data.login.username, `${PREFIJO}barista`);
    assert.equal(res.body.data.login.role, "BARISTA");
    assert.match(String(res.body.data.login.id), /^\d+$/);

    const cookies: string[] = res.headers["set-cookie"] as unknown as string[];
    const sid = cookies.find((c) => c.startsWith("sid="));
    assert.ok(sid, "falta la cookie sid");
    assert.match(sid, /HttpOnly/i);
    assert.match(sid, /SameSite=Lax/i);
    assert.match(sid, /Max-Age=1800/i);
  });

  test("CA-1: el rol mozo se expone como WAITER", async () => {
    const res = await consultarHTTP(request.agent(app), LOGIN, {
      username: `${PREFIJO}mozo`,
      password: CLAVE,
    });
    assert.equal(res.body.data.login.role, "WAITER");
  });

  test("CA-2: usuario inexistente devuelve UNAUTHENTICATED con mensaje genérico", async () => {
    const res = await consultarHTTP(request.agent(app), LOGIN, {
      username: `${PREFIJO}no_existe`,
      password: CLAVE,
    });

    assert.equal(res.body.errors[0].extensions.code, "UNAUTHENTICATED");
    assert.equal(
      res.body.errors[0].message,
      "Usuario o contraseña incorrectos.",
    );
  });

  test("CA-3: contraseña incorrecta devuelve el mismo mensaje y código que usuario inexistente", async () => {
    const inexistente = await consultarHTTP(request.agent(app), LOGIN, {
      username: `${PREFIJO}no_existe`,
      password: CLAVE,
    });
    const incorrecta = await consultarHTTP(request.agent(app), LOGIN, {
      username: `${PREFIJO}barista`,
      password: "otra-clave",
    });

    assert.equal(incorrecta.body.errors[0].extensions.code, "UNAUTHENTICATED");
    assert.equal(
      incorrecta.body.errors[0].message,
      inexistente.body.errors[0].message,
    );
    assert.equal(incorrecta.body.data, null);
  });

  test("CA-4: usuario o contraseña vacíos devuelven BAD_USER_INPUT", async () => {
    const sinUsuario = await consultarHTTP(request.agent(app), LOGIN, {
      username: "",
      password: CLAVE,
    });
    const sinClave = await consultarHTTP(request.agent(app), LOGIN, {
      username: `${PREFIJO}barista`,
      password: "",
    });

    assert.equal(sinUsuario.body.errors[0].extensions.code, "BAD_USER_INPUT");
    assert.equal(sinClave.body.errors[0].extensions.code, "BAD_USER_INPUT");
  });

  test("CA-13: la respuesta del login no contiene password, hash ni stack", async () => {
    const ok = await consultarHTTP(request.agent(app), LOGIN, {
      username: `${PREFIJO}barista`,
      password: CLAVE,
    });
    const mal = await consultarHTTP(request.agent(app), LOGIN, {
      username: `${PREFIJO}barista`,
      password: "otra-clave",
    });

    for (const res of [ok, mal]) {
      const texto = JSON.stringify(res.body);
      assert.ok(!/password|\$2[aby]\$|stacktrace|node_modules/i.test(texto));
    }
  });
});

describe("GraphQL currentUser", () => {
  after(async () => {
    await borrarUsuariosPrueba(PREFIJO);
  });

  test("CA-6: sin sesión devuelve null sin error", async () => {
    const res = await consultarHTTP(request.agent(app), CURRENT_USER);

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data.currentUser, null);
  });

  test("CA-6: con sesión devuelve el usuario logueado", async () => {
    const agente = request.agent(app);
    await consultarHTTP(agente, LOGIN, {
      username: `${PREFIJO}mozo`,
      password: CLAVE,
    });

    const res = await consultarHTTP(agente, CURRENT_USER);

    assert.equal(res.body.data.currentUser.username, `${PREFIJO}mozo`);
    assert.equal(res.body.data.currentUser.role, "WAITER");
  });
});
