import type { Resolvers } from "../generated";
import { testEnvResolvers } from "./test-env";

export function buildResolvers(includeTestEnv: boolean): Resolvers {
  return {
    Query: {},
    Mutation: includeTestEnv ? { ...testEnvResolvers.Mutation } : {},
    Product: {},
    Order: {},
    OrderItem: {},
    Table: {},
    Review: {},
    User: {},
    Variety: {},
    OriginReport: {},
  };
}