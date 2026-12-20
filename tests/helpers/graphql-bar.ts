import request from "supertest";

import app from "../../src/app";
import * as db from "../../src/db";
import type { GraphQLContext } from "../../src/graphql/context";
import { createGraphQLLoaders } from "../../src/graphql/loaders";
import type { Rol } from "../../src/tipos";
import { cookieDeSesion, usuarioDeSesion } from "./graphql-auth";

export interface Respuesta {
  data: Record<string, unknown> | null;
  errors?: { message: string; extensions?: { code?: string } }[];
}

export const CAMBIAR_ESTADO = `
  mutation CambiarEstado($id: ID!, $status: OrderStatus!) {
    changeOrderStatus(id: $id, status: $status) { id status }
  }
`;

export async function enviar(
  query: string,
  variables: Record<string, unknown> = {},
  cookie?: string,
): Promise<Respuesta> {
  const peticion = request(app)
    .post("/graphql")
    .set("Content-Type", "application/json");
  if (cookie) peticion.set("Cookie", cookie);
  const respuesta = await peticion.send({ query, variables });
  return respuesta.body as Respuesta;
}

export function cookieDe(rol: Rol): string {
  return cookieDeSesion(usuarioDeSesion(rol));
}

export function codigo(cuerpo: Respuesta): string | undefined {
  return cuerpo.errors?.[0]?.extensions?.code;
}

export async function insertarPedido(
  estado: string,
  numeroMesa = 1,
): Promise<number> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO pedidos (mesa_id, cliente, estado, total)
     VALUES ((SELECT id FROM mesas WHERE numero = $1), 'cliente de prueba', $2, 1000)
     RETURNING id`,
    [numeroMesa, estado],
  );
  return rows[0].id;
}

export async function estadoEnBase(id: number): Promise<string> {
  const { rows } = await db.query<{ estado: string }>(
    "SELECT estado FROM pedidos WHERE id = $1",
    [id],
  );
  return rows[0].estado;
}

export async function idDeMesa(numero: number): Promise<number> {
  const { rows } = await db.query<{ id: number }>(
    "SELECT id FROM mesas WHERE numero = $1",
    [numero],
  );
  return rows[0].id;
}

/** Contexto mínimo para llamar a un resolver de campo sin pasar por HTTP. */
export function contextoDe(rol: Rol | null): GraphQLContext {
  return {
    user: rol === null ? null : usuarioDeSesion(rol),
    loaders: createGraphQLLoaders(),
  } as unknown as GraphQLContext;
}
