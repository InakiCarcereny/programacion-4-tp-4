import * as usuarios from "../../services/usuarios.service";
import {
  crearSesion,
  destruirSesion,
} from "../../middleware/sesion";
import {
  intentosAgotados,
  registrarFallo,
} from "../../middleware/limite-login";
import {
  toGraphQLError,
  tooManyRequests,
  unauthenticated,
} from "../errors";
import type { Resolvers } from "../generated";
import { toUser } from "../user-mapper";
import { validar } from "../validation";
import { loginSchema } from "../validation/auth-validation";

const MENSAJE_CREDENCIALES = "Usuario o contraseña incorrectos.";

export const authResolvers: Pick<Resolvers, "Query" | "Mutation"> = {
  Query: {
    currentUser: (_parent, _args, context) =>
      context.user === null ? null : toUser(context.user),
  },
  Mutation: {
    login: async (_parent, args, context) => {
      const datos = validar(loginSchema, args);
      const clave = context.request.ip ?? "desconocida";

      if (intentosAgotados(clave)) {
        throw tooManyRequests(
          "Demasiados intentos. Probá de nuevo en unos minutos.",
        );
      }

      try {
        const usuario = await usuarios.autenticar(
          datos.username,
          datos.password,
        );

        if (usuario === null) {
          registrarFallo(clave);
          throw unauthenticated(MENSAJE_CREDENCIALES);
        }

        destruirSesion(context.request);
        crearSesion(context.request, context.response, {
          id: usuario.id,
          username: usuario.username,
          rol: usuario.rol,
          nombre: usuario.nombre,
        });

        return toUser(usuario);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
    logout: (_parent, _args, context) => {
      destruirSesion(context.request);
      context.response.clearCookie("sid", { path: "/" });
      return true;
    },
  },
};
