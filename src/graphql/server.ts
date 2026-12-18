import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import type {
  Express,
  NextFunction,
  Request,
  Response,
} from "express";
import fs from "node:fs";
import path from "node:path";

import type { GraphQLContext } from "./context";
import { createGraphQLContext } from "./context";
import {
  aliasLimitRule,
  complexityLimitRule,
  depthLimitRule,
  fieldLimitRule,
  formatGraphQLError,
} from "./security";

import { resolvers } from "./resolvers";

const schemaPath = path.join(__dirname, "schema.graphql");
const typeDefs = fs.readFileSync(schemaPath, "utf8");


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
      complexityLimitRule,
    ],
    formatError: formatGraphQLError,
  });

  await server.start();

  app.use(
    "/graphql",
    (
      req: Request,
      res: Response,
      next: NextFunction,
    ): void => {
      if (Array.isArray(req.body) && req.body.length > 5) {
        res.status(429).json({
          errors: [
            {
              message: "Too many operations in one request.",
              extensions: {
                code: "TOO_MANY_REQUESTS",
              },
            },
          ],
        });
        return;
      }

      next();
    },
  );

  app.use(
    "/graphql",
    expressMiddleware(server, {
      context: createGraphQLContext,
    }),
  );
}