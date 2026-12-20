import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { GraphQLError } from "graphql";

import { validar } from "../src/graphql/validation";
import { createReviewInput } from "../src/graphql/validation/review-validation";

function assertBadUserInput(entrada: unknown): GraphQLError {
  try {
    validar(createReviewInput, entrada);
  } catch (error) {
    assert.ok(error instanceof GraphQLError);
    assert.equal(error.extensions.code, "BAD_USER_INPUT");
    return error;
  }
  assert.fail("se esperaba un BAD_USER_INPUT");
}

describe("createReviewInput", () => {
  test("accepts a valid review", () => {
    const resultado = validar(createReviewInput, { text: "Muy rico", rating: 5 });
    assert.deepEqual(resultado, { text: "Muy rico", rating: 5 });
  });

  test("CA-5: rejects empty text with BAD_USER_INPUT", () => {
    assertBadUserInput({ text: "", rating: 3 });
  });

  test("CA-5: rejects text with only spaces with BAD_USER_INPUT", () => {
    assertBadUserInput({ text: "     ", rating: 3 });
  });

  test("CA-6: accepts a text of exactly 500 characters", () => {
    const resultado = validar(createReviewInput, { text: "a".repeat(500), rating: 3 });
    assert.equal(resultado.text.length, 500);
  });

  test("CA-6: rejects a text of 501 characters with BAD_USER_INPUT", () => {
    assertBadUserInput({ text: "a".repeat(501), rating: 3 });
  });

  test("CA-7: rejects rating 0 and 6 with BAD_USER_INPUT", () => {
    assertBadUserInput({ text: "ok", rating: 0 });
    assertBadUserInput({ text: "ok", rating: 6 });
  });

  test("CA-7: rejects a non-integer rating with BAD_USER_INPUT", () => {
    assertBadUserInput({ text: "ok", rating: 3.5 });
  });

  test("CA-7: accepts the limits 1 and 5", () => {
    assert.equal(validar(createReviewInput, { text: "ok", rating: 1 }).rating, 1);
    assert.equal(validar(createReviewInput, { text: "ok", rating: 5 }).rating, 5);
  });

  test("CA-8: keeps HTML as the user typed it", () => {
    const html = "<img src=x onerror=alert(1)>";
    assert.equal(validar(createReviewInput, { text: html, rating: 4 }).text, html);
  });

  test("CA-9: error messages do not reflect the input", () => {
    const error = assertBadUserInput({
      text: `<script>alert(1)</script>${"x".repeat(600)}`,
      rating: 3,
    });
    assert.ok(!error.message.includes("<script>"));
    assert.ok(!error.message.includes("alert"));
  });
});
