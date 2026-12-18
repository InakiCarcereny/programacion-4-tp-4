import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { GraphQLError } from "graphql";
import { z } from "zod";

import {
  enteroEntre,
  idPositivo,
  textoEntre,
  validar,
} from "../../src/graphql/validation";

function assertBadUserInput(fn: () => unknown, fragmento: string): void {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof GraphQLError);
    assert.equal(error.extensions.code, "BAD_USER_INPUT");
    assert.ok(error.message.includes(fragmento));
    return true;
  });
}

describe("reusable Zod validations", () => {
  test("validar returns the parsed data on success", () => {
    assert.equal(validar(z.number().int(), 5), 5);
  });

  test("validar throws BAD_USER_INPUT with a readable message", () => {
    assertBadUserInput(
      () => validar(enteroEntre(1, 20), 0),
      "entre 1 y 20",
    );
  });

  test("idPositivo coerces string ids from GraphQL", () => {
    assert.equal(validar(idPositivo, "31"), 31);
  });

  test("idPositivo rejects garbage ids", () => {
    assertBadUserInput(() => validar(idPositivo, "abc"), "positivo");
  });

  test("textoEntre trims the input", () => {
    assert.equal(validar(textoEntre(1, 10), "  hola  "), "hola");
  });

  test("textoEntre rejects text over the limit", () => {
    assertBadUserInput(
      () => validar(textoEntre(1, 500), "x".repeat(501)),
      "entre 1 y 500",
    );
  });

  test("enteroEntre rejects non-integer values", () => {
    assertBadUserInput(() => validar(enteroEntre(1, 5), 1.5), "entero");
  });
});