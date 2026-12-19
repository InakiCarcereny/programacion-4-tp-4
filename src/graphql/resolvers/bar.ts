import type { Resolvers } from "../generated";

export const barResolvers: Pick<
  Resolvers,
  "Query" | "Mutation" | "Table"
> = {
  Query: {},
  Mutation: {},
  Table: {},
};