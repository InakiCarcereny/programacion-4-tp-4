import * as reportes from "../../services/reportes.service";
import { requireRole } from "../authorization";
import { toGraphQLError } from "../errors";
import type { Resolvers } from "../generated";
import { validar } from "../validation";
import { originReportSchema } from "../validation/admin-validation";

export const reportResolvers: Pick<
  Resolvers,
  "Query" | "OriginReport"
> = {
  Query: {
    originReport: async (_parent, args, context) => {
      requireRole(context, "admin");
      const { desde, hasta } = validar(originReportSchema, {
        from: args.from,
        to: args.to,
      });

      try {
        const filas = await reportes.reportePorOrigen(desde, hasta);
        return filas.map((fila) => ({
          origin: fila.origen,
          units: fila.unidades,
          revenue: fila.facturado,
        }));
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
  OriginReport: {},
};
