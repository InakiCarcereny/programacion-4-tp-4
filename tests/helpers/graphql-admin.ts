import request from "supertest";

import { app } from "./graphql-helpers";
import { cookieDeSesion } from "./graphql-auth";
import type { Rol } from "../../src/tipos";
import type { UsuarioPrueba } from "./graphql-users";

export function consultarComo(
  cookie: string | null,
  operacion: string,
  variables: Record<string, unknown> = {},
): Promise<request.Response> {
  const peticion = request(app)
    .post("/graphql")
    .set("Content-Type", "application/json");

  if (cookie !== null) {
    peticion.set("Cookie", cookie);
  }

  return peticion.send({ query: operacion, variables });
}

export function cookieDeUsuario(usuario: UsuarioPrueba): string {
  return cookieDeSesion({
    id: usuario.id,
    username: usuario.username,
    rol: usuario.rol,
    nombre: "Usuario de prueba",
  });
}

export function codigoDeError(res: request.Response): string | undefined {
  const errores = res.body.errors as
    | { extensions?: { code?: string } }[]
    | undefined;
  return errores?.[0]?.extensions?.code;
}

export const ROLES_NO_ADMIN: Rol[] = ["cliente", "mozo", "barista"];
