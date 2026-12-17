import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import type { Express } from "express";
import fs from "node:fs";
import path from "node:path";

import type { GraphQLContext } from "./context";
import { createGraphQLContext } from "./context";
import {
  aliasLimitRule,
  depthLimitRule,
  fieldLimitRule,
  formatGraphQLError,
} from "./security";

const schemaPath = path.join(__dirname, "schema.graphql");
const typeDefs = fs.readFileSync(schemaPath, "utf8");

const resolvers = {};

export async function configureGraphQL(app: Express): Promise<void> {
  const server = new ApolloServer<GraphQLContext>({
    typeDefs,
    resolvers,
    csrfPrevention: true,
    introspection: process.env.NODE_ENV !== "production",
    includeStacktraceInErrorResponses: false,
    validationRules: [
      depthLimitRule,
      aliasLimitRule,
      fieldLimitRule,
    ],
    formatError: formatGraphQLError,
  });

  await server.start();

  app.use(
    "/graphql",
    expressMiddleware(server, {
      context: createGraphQLContext,
    }),
  );
}