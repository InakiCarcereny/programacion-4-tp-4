import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { prepararBase } from "./helpers";
import { montarGraphQL } from "./helpers/graphql-helpers";
import { consultarComo, cookieDeUsuario } from "./helpers/graphql-admin";
import {
  borrarUsuariosPrueba,
  crearUsuarioPrueba,
  type UsuarioPrueba,
} from "./helpers/graphql-users";
import * as db from "../src/db";

const PREFIJO = "gqlusers_";

const USERS = `
  query Usuarios {
    users {
      id
      username
      role
    }
  }
`;

interface UsuarioRespuesta {
  id: string;
  username: string;
  role: string;
}

let admin: UsuarioPrueba;

before(async () => {
  await prepararBase();
  await montarGraphQL();
  admin = await crearUsuarioPrueba(`${PREFIJO}admin`, "Gql_Clave_2024!", "admin");
});

describe("GraphQL users", () => {
  after(async () => {
    await borrarUsuariosPrueba(PREFIJO);
  });

  test("CA-1: un admin lista usuarios con id, username y role", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), USERS);

    assert.equal(res.body.errors, undefined);
    const lista = res.body.data.users as UsuarioRespuesta[];
    const yo = lista.find((u) => u.username === `${PREFIJO}admin`);
    assert.ok(yo);
    assert.equal(yo.role, "ADMIN");
    assert.equal(yo.id, String(admin.id));
    for (const usuario of lista) {
      assert.ok(["ADMIN", "BARISTA", "WAITER", "CUSTOMER"].includes(usuario.role));
    }
  });

  test("CA-1: la respuesta no contiene contraseñas ni hashes", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), USERS);

    assert.ok(!/password|\$2[aby]\$/i.test(JSON.stringify(res.body)));
  });

  test("CA-1: la lista tiene un tope de 50 usuarios", async () => {
    await db.query(
      `INSERT INTO usuarios (username, password, rol)
       SELECT $1 || g, 'sin-hash', 'cliente' FROM generate_series(1, 55) AS g`,
      [`${PREFIJO}masivo_`],
    );

    const res = await consultarComo(cookieDeUsuario(admin), USERS);

    assert.equal(res.body.errors, undefined);
    assert.equal((res.body.data.users as UsuarioRespuesta[]).length, 50);
  });

  test("CA-1: pedir password en la selección no es posible", async () => {
    const res = await consultarComo(
      cookieDeUsuario(admin),
      "query Usuarios { users { id password } }",
    );

    assert.ok(res.body.errors);
    assert.equal(res.body.data, undefined);
  });
});
