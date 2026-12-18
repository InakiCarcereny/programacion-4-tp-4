import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { GraphQLError } from "graphql";

import { requireAuth, requireRole } from "../../src/graphql/authorization";
import type { GraphQLContext } from "../../src/graphql/context";
import type { Rol, UsuarioSesion } from "../../src/tipos";

function usuario(rol: Rol): UsuarioSesion {
  return { id: 1, username: "usuario", nombre: "Usuario", rol };
}

function contexto(user: UsuarioSesion | null): GraphQLContext {
  return { user } as unknown as GraphQLContext;
}

function assertThrowsCode(fn: () => unknown, code: string): void {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof GraphQLError);
    assert.equal(error.extensions.code, code);
    return true;
  });
}

describe("requireAuth", () => {
  test("returns the session user when authenticated", () => {
    const user = usuario("cliente");
    assert.equal(requireAuth(contexto(user)), user);
  });

  test("throws UNAUTHENTICATED when anonymous", () => {
    assertThrowsCode(() => requireAuth(contexto(null)), "UNAUTHENTICATED");
  });
});

describe("requireRole", () => {
  test("returns the user when the role is allowed", () => {
    const user = usuario("admin");
    assert.equal(requireRole(contexto(user), "admin"), user);
  });

  test("accepts any of the listed roles", () => {
    const barista = usuario("barista");
    assert.equal(requireRole(contexto(barista), "mozo", "barista"), barista);
  });

  test("throws UNAUTHENTICATED when anonymous", () => {
    assertThrowsCode(() => requireRole(contexto(null), "admin"), "UNAUTHENTICATED");
  });

  test("throws FORBIDDEN when the role is not allowed", () => {
    assertThrowsCode(() => requireRole(contexto(usuario("cliente")), "admin"), "FORBIDDEN");
  });
});