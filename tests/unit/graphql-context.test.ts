import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { Request, Response } from "express";
import crypto from "node:crypto";

import { createGraphQLContext } from "../../src/graphql/context";
import { sesiones } from "../../src/middleware/sesion";
import { cookieDeRol, usuarioDeSesion } from "../helpers/graphql-auth";

function pedirConCookie(cookie: string): Request {
  return { headers: { cookie } } as unknown as Request;
}

function pedirAnonimo(): Request {
  return { headers: {} } as unknown as Request;
}

async function contextoCon(
  req: Request,
): Promise<ReturnType<typeof createGraphQLContext> extends Promise<infer T> ? T : never> {
  return createGraphQLContext({
    req,
    res: {} as unknown as Response,
  });
}

describe("GraphQL context", () => {
  test("anonymous requests get no user and no session", async () => {
    const context = await contextoCon(pedirAnonimo());

    assert.equal(context.user, null);
    assert.equal(context.session, null);
  });

  test("a session cookie carries the user into the context", async () => {
    const usuario = usuarioDeSesion("barista");
    const context = await contextoCon(
      pedirConCookie(cookieDeRol("barista")),
    );

    assert.ok(context.session);
    assert.ok(context.user);
    assert.equal(context.user.username, usuario.username);
    assert.equal(context.user.rol, "barista");
  });

  test("each request gets fresh loaders", async () => {
    const primero = await contextoCon(pedirConCookie(cookieDeRol("cliente")));
    const segundo = await contextoCon(pedirConCookie(cookieDeRol("cliente")));

    assert.notEqual(
      primero.loaders.productsById,
      segundo.loaders.productsById,
    );
    assert.notEqual(primero.loaders.tablesById, segundo.loaders.tablesById);
  });

  test("expired sessions are treated as anonymous", async () => {
    const id = crypto.randomUUID();
    sesiones.set(id, {
      usuario: usuarioDeSesion("admin"),
      creadaEn: Date.now() - 60 * 60 * 1000,
      expiraEn: Date.now() - 1000,
    });

    const context = await contextoCon(pedirConCookie(`sid=${id}`));

    assert.equal(context.user, null);
    assert.equal(context.session, null);
  });
});