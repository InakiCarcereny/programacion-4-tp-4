import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  badUserInput,
  forbidden,
  internalError,
  notFound,
  toGraphQLError,
  tooManyRequests,
  unauthenticated,
} from "../../src/graphql/errors";
import type { ErrorHttp } from "../../src/tipos";

function errorHttp(message: string, status: number): ErrorHttp {
  const error = new Error(message) as ErrorHttp;
  error.status = status;
  return error;
}

describe("GraphQL error helpers", () => {
  test("each helper sets its code", () => {
    assert.equal(badUserInput("x").extensions.code, "BAD_USER_INPUT");
    assert.equal(notFound().extensions.code, "NOT_FOUND");
    assert.equal(unauthenticated().extensions.code, "UNAUTHENTICATED");
    assert.equal(forbidden().extensions.code, "FORBIDDEN");
    assert.equal(tooManyRequests().extensions.code, "TOO_MANY_REQUESTS");
    assert.equal(internalError().extensions.code, "INTERNAL_SERVER_ERROR");
  });

  test("messages are in Spanish", () => {
    assert.equal(unauthenticated().message, "Necesitás iniciar sesión.");
    assert.equal(forbidden().message, "No tenés permisos para esta operación.");
    assert.equal(internalError().message, "Ocurrió un error inesperado.");
  });

  test("custom messages are preserved", () => {
    assert.equal(
      notFound("El producto no existe.").message,
      "El producto no existe.",
    );
  });

  test("toGraphQLError passes GraphQL errors through", () => {
    const original = badUserInput("ya formado");
    assert.equal(toGraphQLError(original), original);
  });

  test("toGraphQLError maps ErrorHttp status to codes", () => {
    const validation = toGraphQLError(
      errorHttp("La cantidad debe ser un entero.", 400),
    );
    assert.equal(validation.extensions.code, "BAD_USER_INPUT");
    assert.equal(validation.message, "La cantidad debe ser un entero.");

    const missing = toGraphQLError(errorHttp("El pedido no existe.", 404));
    assert.equal(missing.extensions.code, "NOT_FOUND");
    assert.equal(missing.message, "El pedido no existe.");
  });

  test("toGraphQLError masks unexpected errors", () => {
    const internal = new Error("ECONNREFUSED 127.0.0.1:5432 user=admin");
    const masked = toGraphQLError(internal);

    assert.equal(masked.extensions.code, "INTERNAL_SERVER_ERROR");
    assert.equal(masked.message, "Ocurrió un error inesperado.");
    assert.ok(!masked.message.includes("ECONNREFUSED"));
  });

  test("toGraphQLError survives non-Error values", () => {
    assert.equal(
      toGraphQLError("boom").extensions.code,
      "INTERNAL_SERVER_ERROR",
    );
    assert.equal(
      toGraphQLError(undefined).extensions.code,
      "INTERNAL_SERVER_ERROR",
    );
  });
});