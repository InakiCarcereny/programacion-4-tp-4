import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import request from "supertest";

import { prepararBase } from "./helpers";
import { app, consultarHTTP, montarGraphQL } from "./helpers/graphql-helpers";
import {
  borrarUsuariosPrueba,
  cookieDeSetCookie,
  crearUsuarioPrueba,
} from "./helpers/graphql-users";
import { sesiones } from "../src/middleware/sesion";
import { reiniciarIntentos } from "../src/middleware/limite-login";

const LOGIN = `
  mutation Login($username: String!, $password: String!) {
    login(username: $username, password: $password) {
      id
    }
  }
`;

const LOGOUT = `
  mutation Logout {
    logout
  }
`;

const CURRENT_USER = `
  query CurrentUser {
    currentUser {
      username
    }
  }
`;

const PREFIJO = "gqlsesion_";
const CLAVE = "Gql_Clave_2024!";
const USUARIO = `${PREFIJO}admin`;

async function iniciarSesion(): Promise<{
  sid: string;
  agente: ReturnType<typeof request.agent>;
}> {
  const agente = request.agent(app);
  const res = await consultarHTTP(agente, LOGIN, {
    username: USUARIO,
    password: CLAVE,
  });
  const sid = cookieDeSetCookie(res.headers["set-cookie"]);
  assert.ok(sid, "el login no emitió la cookie sid");
  return { sid, agente };
}

function consultarConCookie(
  sid: string,
  operacion: string,
): Promise<request.Response> {
  return request(app)
    .post("/graphql")
    .set("Content-Type", "application/json")
    .set("Cookie", sid)
    .send({ query: operacion });
}

before(async () => {
  await prepararBase();
  await montarGraphQL();
  await crearUsuarioPrueba(USUARIO, CLAVE, "admin");
});

beforeEach(() => {
  reiniciarIntentos();
});

describe("GraphQL sesión", () => {
  after(async () => {
    await borrarUsuariosPrueba(PREFIJO);
  });

  test("CA-5: un nuevo login invalida el sid anterior y emite otro", async () => {
    const primera = await iniciarSesion();

    const segundo = await consultarHTTP(primera.agente, LOGIN, {
      username: USUARIO,
      password: CLAVE,
    });
    const sidNuevo = cookieDeSetCookie(segundo.headers["set-cookie"]);

    assert.ok(sidNuevo);
    assert.notEqual(sidNuevo, primera.sid);

    const conViejo = await consultarConCookie(primera.sid, CURRENT_USER);
    assert.equal(conViejo.body.data.currentUser, null);

    const conNuevo = await consultarConCookie(sidNuevo, CURRENT_USER);
    assert.equal(conNuevo.body.data.currentUser.username, USUARIO);
  });

  test("CA-7: logout devuelve true, borra la cookie e invalida la sesión en el servidor", async () => {
    const { sid, agente } = await iniciarSesion();
    const id = sid.slice("sid=".length);
    assert.ok(sesiones.has(id));

    const res = await consultarHTTP(agente, LOGOUT);

    assert.equal(res.body.data.logout, true);
    const borrada = (res.headers["set-cookie"] as unknown as string[]).find(
      (c) => c.startsWith("sid="),
    );
    assert.ok(borrada, "logout debe limpiar la cookie sid");
    assert.match(borrada, /(Expires=Thu, 01 Jan 1970|Max-Age=0|sid=;)/i);

    assert.equal(sesiones.has(id), false);

    const reuso = await consultarConCookie(sid, CURRENT_USER);
    assert.equal(reuso.body.data.currentUser, null);
  });

  test("CA-8: logout sin sesión devuelve true", async () => {
    const res = await consultarHTTP(request.agent(app), LOGOUT);

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data.logout, true);
  });

  test("CA-9: una sesión vencida devuelve currentUser null", async () => {
    const { sid } = await iniciarSesion();
    const sesion = sesiones.get(sid.slice("sid=".length));
    assert.ok(sesion);
    sesion.expiraEn = Date.now() - 1000;

    const res = await consultarConCookie(sid, CURRENT_USER);

    assert.equal(res.body.data.currentUser, null);
  });
});
