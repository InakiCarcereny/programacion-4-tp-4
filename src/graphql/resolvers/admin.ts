import * as conexion from "../../services/conexion.service";
import { requireRole } from "../authorization";
import { forbidden, toGraphQLError } from "../errors";
import type { Resolvers } from "../generated";
import { validar } from "../validation";
import { testConnectionSchema } from "../validation/admin-validation";

export const adminResolvers: Pick<Resolvers, "Mutation"> = {
  Mutation: {
    testConnection: async (_parent, args, context) => {
      requireRole(context, "admin");
      const { host } = validar(testConnectionSchema, args);

      if (!conexion.estaPermitido(host)) {
        throw forbidden("Host no permitido.");
      }

      try {
        return await conexion.probarConexion(host);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
};
