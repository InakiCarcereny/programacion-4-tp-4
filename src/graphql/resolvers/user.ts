import * as usuarios from "../../services/usuarios.service";
import { requireRole } from "../authorization";
import { forbidden, notFound, toGraphQLError } from "../errors";
import type { Resolvers } from "../generated";
import { fromGraphQLRole, toUser } from "../user-mapper";
import { validar } from "../validation";
import { changeUserRoleSchema } from "../validation/admin-validation";

export const userResolvers: Pick<
  Resolvers,
  "Query" | "Mutation" | "User"
> = {
  Query: {
    users: async (_parent, _args, context) => {
      requireRole(context, "admin");

      try {
        const lista = await usuarios.listar();
        return lista.map(toUser);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
  Mutation: {
    changeUserRole: async (_parent, args, context) => {
      const actual = requireRole(context, "admin");
      const { userId, role } = validar(changeUserRoleSchema, args);

      if (userId === actual.id) {
        throw forbidden("No podés cambiar tu propio rol.");
      }

      try {
        const usuario = await usuarios.actualizar(userId, {
          rol: fromGraphQLRole(role),
        });
        if (usuario === null) {
          throw notFound("No se encontró el usuario.");
        }
        return toUser(usuario);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
  User: {},
};
