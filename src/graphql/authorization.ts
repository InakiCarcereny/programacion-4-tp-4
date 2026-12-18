import type { Rol, UsuarioSesion } from "../tipos";
import { forbidden, unauthenticated } from "./errors";
import type { GraphQLContext } from "./context";

export function requireAuth(context: GraphQLContext): UsuarioSesion {
  if (context.user === null) {
    throw unauthenticated();
  }
  return context.user;
}

export function requireRole(
  context: GraphQLContext,
  ...roles: Rol[]
): UsuarioSesion {
  const user = requireAuth(context);
  if (!roles.includes(user.rol)) {
    throw forbidden();
  }
  return user;
}