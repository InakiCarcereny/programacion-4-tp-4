import type { Resolvers } from "../generated";
import {
  resetear as resetearBase,
  sembrar,
  type SembrarResultado,
} from "../../services/entorno-test.service";

type TestMutations = NonNullable<Resolvers["Mutation"]> & {
  resetear: () => Promise<boolean>;
  sembrar: () => Promise<SembrarResultado>;
};

export const testEnvResolvers: { Mutation: TestMutations } = {
  Mutation: {
    resetear: async (): Promise<boolean> => {
      await resetearBase();
      return true;
    },
    sembrar: async (): Promise<SembrarResultado> => sembrar(),
  },
};