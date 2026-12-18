import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import request from "supertest";

import { app, montarGraphQL } from "./helpers/graphql-helpers";

process.env.NODE_ENV = "production";

before(async () => {
  await montarGraphQL();
});

describe("GraphQL CSRF prevention", () => {
  test("rejects POST requests with a simple content type", async () => {
    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "text/plain")
      .send(JSON.stringify({ query: "query CurrentUser { currentUser { id } }" }));

    assert.notEqual(response.status, 200);
    assert.ok(!JSON.stringify(response.body ?? "").includes('"data"'));
  });

  test("accepts POST requests with application/json", async () => {
    const response = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: "query CurrentUser { currentUser { id } }" });

    assert.equal(response.status, 200);
    assert.ok(response.body.data);
  });
});