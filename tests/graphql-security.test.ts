import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import request from "supertest";

import app from "../src/app";
import { configureGraphQL } from "../src/graphql/server";

process.env.NODE_ENV = "production";

before(async () => {
  await configureGraphQL(app);
});

describe("GraphQL security", () => {
  test("disables introspection in production", async () => {
    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
        query: `
          query IntrospectionTest {
            __schema {
              queryType {
                name
              }
            }
          }
        `,
      });

    assert.equal(response.status, 400);
    assert.ok(response.body.errors);

      test("rejects operations with too many fields", async () => {
    const campos = Array.from({ length: 101 }, () => "id").join(" ");

    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
        query: `query FieldLimitTest { currentUser { ${campos} } }`,
      });

    assert.equal(response.status, 400);
    assert.equal(
      response.body.errors[0].extensions.code,
      "TOO_MANY_REQUESTS",
    );
    assert.ok(response.body.errors[0].message.includes("campos"));
  });
  });

  test("rejects operations with too many aliases", async () => {
    const aliases = Array.from(
      { length: 11 },
      (_, index) => `user${index}: currentUser { id }`,
    ).join("\n");

    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
        query: `query AliasLimitTest { ${aliases} }`,
      });

    assert.equal(response.status, 400);
    assert.equal(
      response.body.errors[0].extensions.code,
      "TOO_MANY_REQUESTS",
    );
  });

  test("rejects operations that are too deep", async () => {
    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
        query: `
          query DepthLimitTest {
            order(id: "1") {
              table {
                orders {
                  table {
                    orders {
                      table {
                        orders {
                          id
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        `,
      });

    assert.equal(response.status, 400);
    assert.ok(response.body.errors);
  });

  test("rejects operations that are too complex", async () => {
    const fields = Array.from(
      { length: 11 },
      (_, index) => `products${index}: products { id }`,
    ).join("\n");

    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
        query: `query ComplexityLimitTest { ${fields} }`,
      });

    assert.equal(response.status, 400);
    assert.equal(
      response.body.errors[0].extensions.code,
      "TOO_MANY_REQUESTS",
    );
  });

  test("rejects batches with more than five operations", async () => {
    const operations = Array.from({ length: 6 }, () => ({
      query: "query CurrentUser { currentUser { id } }",
    }));

    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send(operations);

    assert.equal(response.status, 429);
    assert.equal(
      response.body.errors[0].extensions.code,
      "TOO_MANY_REQUESTS",
    );
  });

  test("rejects request bodies larger than 100 KB", async () => {
    const largeQuery = `{ currentUser { id } ${"x".repeat(110_000)} }`;

    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
        query: largeQuery,
      });

    assert.equal(response.status, 413);
  });

  test("does not expose stack traces", async () => {
    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
        query: "query InvalidQuery { unknownField }",
      });

    const responseText = JSON.stringify(response.body);

    assert.equal(response.status, 400);
    assert.ok(!responseText.includes("stack"));
    assert.ok(!responseText.includes("node_modules"));
  });

  test("does not suggest field names in production", async () => {
    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: "query TypoTest { curretUser { id } }" });

    const responseText = JSON.stringify(response.body);

    assert.equal(response.status, 400);
    assert.ok(!responseText.includes("Did you mean"));
    assert.ok(!responseText.includes("currentUser"));
    assert.equal(
      response.body.errors[0].message,
      "Ocurrió un error inesperado.",
    );
  });

  test("alias limit message is in Spanish", async () => {
    const aliases = Array.from(
      { length: 11 },
      (_, index) => `user${index}: currentUser { id }`,
    ).join("\n");

    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: `query AliasLimitTest { ${aliases} }` });

    assert.equal(response.status, 400);
    assert.equal(
      response.body.errors[0].message,
      "La operación contiene demasiados alias.",
    );
  });

  test("batching rejection message is in Spanish", async () => {
    const operations = Array.from({ length: 6 }, () => ({
      query: "query CurrentUser { currentUser { id } }",
    }));

    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send(operations);

    assert.equal(response.status, 429);
    assert.equal(
      response.body.errors[0].message,
      "Demasiadas operaciones en una sola petición.",
    );
  });

  test("unexpected errors are masked with a Spanish message", async () => {
    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: "query InvalidQuery { unknownField }" });

    assert.equal(response.status, 400);
    assert.equal(
      response.body.errors[0].message,
      "Ocurrió un error inesperado.",
    );
  });
});