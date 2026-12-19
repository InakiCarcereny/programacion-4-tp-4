import request from "supertest";

import app from "../../src/app";
import { configureGraphQL } from "../../src/graphql/server";

let montado = false;

export { app };

export async function montarGraphQL(): Promise<void> {
  if (montado) {
    return;
  }
  await configureGraphQL(app);
  montado = true;
}

export function consultarHTTP(
  agente: ReturnType<typeof request.agent>,
  operacion: string,
  variables: Record<string, unknown> = {},
): Promise<request.Response> {
  return agente
    .post("/graphql")
    .set("Content-Type", "application/json")
    .send({ query: operacion, variables });
}