import { describe, expect, test } from "vitest";

import { Role } from "../../src/graphql/generated";
import {
  fromGraphQLRole,
  toUser,
} from "../../src/graphql/user-mapper";

describe("toUser", () => {
  test("CA-13: mapea los cuatro roles de la base al enum de GraphQL", () => {
    const base = { id: 7, username: "u", nombre: "U" };

    expect(toUser({ ...base, rol: "admin" }).role).toBe(Role.Admin);
    expect(toUser({ ...base, rol: "barista" }).role).toBe(Role.Barista);
    expect(toUser({ ...base, rol: "mozo" }).role).toBe(Role.Waiter);
    expect(toUser({ ...base, rol: "cliente" }).role).toBe(Role.Customer);
  });

  test("CA-13: el id sale como string y no se copia nada más que id, username y role", () => {
    const fila = {
      id: 7,
      username: "u",
      nombre: "U",
      rol: "admin",
      password: "$2a$12$hash",
    };

    const usuario = toUser(fila);

    expect(usuario).toEqual({ id: "7", username: "u", role: Role.Admin });
    expect(JSON.stringify(usuario)).not.toContain("password");
  });
});

describe("fromGraphQLRole", () => {
  test("CA-3: convierte el enum de GraphQL al rol de la base", () => {
    expect(fromGraphQLRole(Role.Admin)).toBe("admin");
    expect(fromGraphQLRole(Role.Barista)).toBe("barista");
    expect(fromGraphQLRole(Role.Waiter)).toBe("mozo");
    expect(fromGraphQLRole(Role.Customer)).toBe("cliente");
  });
});
