import type { Resolvers } from "../generated";

export const userResolvers: Pick<
  Resolvers,
  "Query" | "Mutation" | "User"
> = {
  Query: {},
  Mutation: {},
  User: {},
};