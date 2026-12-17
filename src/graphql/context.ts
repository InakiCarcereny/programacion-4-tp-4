import type { Request, Response } from "express";
import type { ExpressContextFunctionArgument } from "@apollo/server/express4";

import {
  obtenerSesion as getSession,
} from "../middleware/sesion";
import type {
  Sesion as Session,
  UsuarioSesion as SessionUser,
} from "../tipos";

export interface GraphQLContext {
  request: Request;
  response: Response;
  session: Session | null;
  user: SessionUser | null;
}

export async function createGraphQLContext({
  req,
  res,
}: ExpressContextFunctionArgument): Promise<GraphQLContext> {
  const session = getSession(req);

  return {
    request: req,
    response: res,
    session,
    user: session?.usuario ?? null,
  };
}