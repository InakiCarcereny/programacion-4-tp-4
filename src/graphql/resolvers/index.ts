import type { Resolvers } from "../generated";
import { adminResolvers } from "./admin";
import { authResolvers } from "./auth";
import { barResolvers } from "./bar";
import { orderResolvers } from "./order";
import { productResolvers } from "./product";
import { reportResolvers } from "./report";
import { reviewResolvers } from "./review";
import { testEnvResolvers } from "./test-env";
import { userResolvers } from "./user";

export function buildResolvers(includeTestEnv: boolean): Resolvers {
  return {
    Query: {
      ...productResolvers.Query,
      ...orderResolvers.Query,
      ...reviewResolvers.Query,
      ...barResolvers.Query,
      ...authResolvers.Query,
      ...userResolvers.Query,
      ...reportResolvers.Query,
    },
    Mutation: {
      ...orderResolvers.Mutation,
      ...reviewResolvers.Mutation,
      ...barResolvers.Mutation,
      ...authResolvers.Mutation,
      ...userResolvers.Mutation,
      ...adminResolvers.Mutation,
      ...(includeTestEnv ? testEnvResolvers.Mutation : {}),
    },
    Product: { ...productResolvers.Product },
    Order: { ...orderResolvers.Order },
    OrderItem: { ...orderResolvers.OrderItem },
    Table: { ...barResolvers.Table },
    Review: { ...reviewResolvers.Review },
    User: { ...userResolvers.User },
    Variety: {},
    OriginReport: { ...reportResolvers.OriginReport },
  };
}