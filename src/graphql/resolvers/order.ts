import type { Resolvers } from "../generated";

export const orderResolvers: Pick<
  Resolvers,
  "Query" | "Mutation" | "Order" | "OrderItem"
> = {
  Query: {},
  Mutation: {},
  Order: {},
  OrderItem: {},
};