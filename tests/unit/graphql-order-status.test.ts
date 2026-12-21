import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { GraphQLError } from "graphql";

import { OrderStatus } from "../../src/graphql/generated";
import { validar } from "../../src/graphql/validation";
import {
  assertTransition,
  changeOrderStatusInput,
  isValidTransition,
  toDbStatus,
  toGraphQLStatus,
} from "../../src/graphql/validation/order-status-validation";

const { Pending, InPreparation, Ready, Delivered, Cancelled } = OrderStatus;

describe("order status transitions", () => {
  test("CA-1: allows PENDING→IN_PREPARATION→READY→DELIVERED and PENDING→CANCELLED", () => {
    assert.ok(isValidTransition(Pending, InPreparation));
    assert.ok(isValidTransition(InPreparation, Ready));
    assert.ok(isValidTransition(Ready, Delivered));
    assert.ok(isValidTransition(Pending, Cancelled));
  });

  test("CA-2: rejects every other transition", () => {
    const todos = [Pending, InPreparation, Ready, Delivered, Cancelled];
    const validas = new Set([
      `${Pending}>${InPreparation}`,
      `${InPreparation}>${Ready}`,
      `${Ready}>${Delivered}`,
      `${Pending}>${Cancelled}`,
    ]);
    for (const desde of todos) {
      for (const hacia of todos) {
        assert.equal(
          isValidTransition(desde, hacia),
          validas.has(`${desde}>${hacia}`),
          `${desde} → ${hacia}`,
        );
      }
    }
  });

  test("CA-2: assertTransition throws BAD_USER_INPUT without reflecting the states", () => {
    try {
      assertTransition(Ready, Pending);
      assert.fail("se esperaba un error");
    } catch (error) {
      assert.ok(error instanceof GraphQLError);
      assert.equal(error.extensions.code, "BAD_USER_INPUT");
    }
  });
});

describe("order status mapping", () => {
  test("maps GraphQL statuses to database values and back", () => {
    assert.equal(toDbStatus(Pending), "pendiente");
    assert.equal(toDbStatus(InPreparation), "en_preparacion");
    assert.equal(toDbStatus(Ready), "listo");
    assert.equal(toDbStatus(Delivered), "entregado");
    assert.equal(toDbStatus(Cancelled), "cancelado");
    for (const estado of [Pending, InPreparation, Ready, Delivered, Cancelled]) {
      assert.equal(toGraphQLStatus(toDbStatus(estado)), estado);
    }
  });

  test("CA-8: the legacy 'abierto' status is read as PENDING", () => {
    assert.equal(toGraphQLStatus("abierto"), Pending);
  });
});

describe("changeOrderStatusInput", () => {
  test("coerces a numeric string id", () => {
    const r = validar(changeOrderStatusInput, { id: "31", status: Ready });
    assert.deepEqual(r, { id: 31, status: Ready });
  });

  test("CA-7: rejects ids that are not positive integers with BAD_USER_INPUT", () => {
    for (const id of ["abc", "0", "-5", "1.5", ""]) {
      try {
        validar(changeOrderStatusInput, { id, status: Ready });
        assert.fail(`el id ${JSON.stringify(id)} debería ser inválido`);
      } catch (error) {
        assert.ok(error instanceof GraphQLError);
        assert.equal(error.extensions.code, "BAD_USER_INPUT");
      }
    }
  });
});
