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

const PREFIJO = "gqlrol_";

const CAMBIAR_ROL = `
  mutation CambiarRol($userId: ID!, $role: Role!) {
    changeUserRole(userId: $userId, role: $role) {
      id
      username
      role
    }
  }
`;

let admin: UsuarioPrueba;
let objetivo: UsuarioPrueba;

async function rolEnBase(id: number): Promise<string> {
  const { rows } = await db.query<{ rol: string }>(
    "SELECT rol FROM usuarios WHERE id = $1",
    [id],
  );
  return rows[0].rol;
}

before(async () => {
  await prepararBase();
  await montarGraphQL();
  admin = await crearUsuarioPrueba(`${PREFIJO}admin`, "Gql_Clave_2024!", "admin");
  objetivo = await crearUsuarioPrueba(`${PREFIJO}objetivo`, "Gql_Clave_2024!", "cliente");
});

describe("GraphQL changeUserRole", () => {
  after(async () => {
    await borrarUsuariosPrueba(PREFIJO);
  });

  test("CA-3: un admin cambia el rol de otro usuario y queda guardado", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), CAMBIAR_ROL, {
      userId: String(objetivo.id),
      role: "BARISTA",
    });

    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data.changeUserRole.id, String(objetivo.id));
    assert.equal(res.body.data.changeUserRole.role, "BARISTA");
    assert.equal(await rolEnBase(objetivo.id), "barista");
  });

  test("CA-3: el rol mozo se expone y se guarda como WAITER / mozo", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), CAMBIAR_ROL, {
      userId: String(objetivo.id),
      role: "WAITER",
    });

    assert.equal(res.body.data.changeUserRole.role, "WAITER");
    assert.equal(await rolEnBase(objetivo.id), "mozo");
  });

  test("CA-4: un admin no puede cambiar su propio rol", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), CAMBIAR_ROL, {
      userId: String(admin.id),
      role: "CUSTOMER",
    });

    assert.equal(codigoDeError(res), "FORBIDDEN");
    assert.equal(res.body.errors[0].message, "No podés cambiar tu propio rol.");
    assert.equal(await rolEnBase(admin.id), "admin");
  });

  test("CA-5: un id inexistente devuelve NOT_FOUND", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), CAMBIAR_ROL, {
      userId: "2147483000",
      role: "CUSTOMER",
    });

    assert.equal(codigoDeError(res), "NOT_FOUND");
  });

  for (const invalido of ["abc", "-3", "1.5", "0", ""]) {
    test(`CA-6: userId ${JSON.stringify(invalido)} devuelve BAD_USER_INPUT`, async () => {
      const res = await consultarComo(cookieDeUsuario(admin), CAMBIAR_ROL, {
        userId: invalido,
        role: "CUSTOMER",
      });

      assert.equal(codigoDeError(res), "BAD_USER_INPUT");
    });
  }

  test("CA-6: un rol que no existe en el enum es rechazado sin error interno", async () => {
    const res = await consultarComo(cookieDeUsuario(admin), CAMBIAR_ROL, {
      userId: String(objetivo.id),
      role: "SUPERADMIN",
    });

    assert.notEqual(codigoDeError(res), "INTERNAL_SERVER_ERROR");
    assert.ok(res.body.errors);
  });
});
