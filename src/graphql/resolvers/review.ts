import type { Resolvers } from "../generated";

export const reviewResolvers: Pick<
  Resolvers,
  "Query" | "Mutation" | "Review"
> = {
  Query: {},
  Mutation: {},
  Review: {},
};