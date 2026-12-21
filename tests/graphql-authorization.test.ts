import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { prepararBase } from "./helpers";
import { montarGraphQL } from "./helpers/graphql-helpers";
import {
  codigoDeError,
  consultarComo,
  cookieDeUsuario,
  ROLES_NO_ADMIN,
} from "./helpers/graphql-admin";
import {
  borrarUsuariosPrueba,
  crearUsuarioPrueba,
  type UsuarioPrueba,
} from "./helpers/graphql-users";
import type { Rol } from "../src/tipos";

const PREFIJO = "gqlperm_";

const OPERACIONES: { nombre: string; operacion: string; variables: Record<string, unknown> }[] = [
  {
    nombre: "users",
    operacion: "query Usuarios { users { id } }",
    variables: {},
  },
  {
    nombre: "originReport",
    operacion: "query Reporte { originReport { origin } }",
    variables: {},
  },
  {
    nombre: "changeUserRole",
    operacion: `mutation CambiarRol($userId: ID!, $role: Role!) {
      changeUserRole(userId: $userId, role: $role) { id }
    }`,
    variables: { userId: "999999", role: "CUSTOMER" },
  },
  {
    nombre: "testConnection",
    operacion: `mutation Probar($host: String!) { testConnection(host: $host) }`,
    variables: { host: "localhost" },
  },
];

const usuarios = new Map<Rol, UsuarioPrueba>();

before(async () => {
  await prepararBase();
  await montarGraphQL();
  for (const rol of ["admin", ...ROLES_NO_ADMIN] as Rol[]) {
    usuarios.set(
      rol,
      await crearUsuarioPrueba(`${PREFIJO}${rol}`, "Gql_Clave_2024!", rol),
    );
  }
});

describe("GraphQL permisos de administración", () => {
  after(async () => {
    await borrarUsuariosPrueba(PREFIJO);
  });

  for (const { nombre, operacion, variables } of OPERACIONES) {
    test(`CA-2: ${nombre} sin sesión devuelve UNAUTHENTICATED`, async () => {
      const res = await consultarComo(null, operacion, variables);
      assert.equal(codigoDeError(res), "UNAUTHENTICATED");
    });

    for (const rol of ROLES_NO_ADMIN) {
      test(`CA-2: ${nombre} como ${rol} devuelve FORBIDDEN`, async () => {
        const usuario = usuarios.get(rol);
        assert.ok(usuario);
        const res = await consultarComo(
          cookieDeUsuario(usuario),
          operacion,
          variables,
        );
        assert.equal(codigoDeError(res), "FORBIDDEN");
      });
    }
  }

  test("CA-2: el rol se controla antes de validar la entrada", async () => {
    const anonimo = await consultarComo(
      null,
      `mutation Probar($host: String!) { testConnection(host: $host) }`,
      { host: "127.0.0.1; id" },
    );
    assert.equal(codigoDeError(anonimo), "UNAUTHENTICATED");

    const cliente = usuarios.get("cliente");
    assert.ok(cliente);
    const conRol = await consultarComo(
      cookieDeUsuario(cliente),
      `mutation CambiarRol($userId: ID!, $role: Role!) {
        changeUserRole(userId: $userId, role: $role) { id }
      }`,
      { userId: "abc", role: "ADMIN" },
    );
    assert.equal(codigoDeError(conRol), "FORBIDDEN");
  });
});
