import { GraphQLError } from "graphql";

import type { ErrorHttp } from "../tipos";

export type ErrorCode =
  | "BAD_USER_INPUT"
  | "NOT_FOUND"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "TOO_MANY_REQUESTS"
  | "INTERNAL_SERVER_ERROR";

function graphqlError(message: string, code: ErrorCode): GraphQLError {
  return new GraphQLError(message, {
    extensions: { code },
  });
}

export function badUserInput(message: string): GraphQLError {
  return graphqlError(message, "BAD_USER_INPUT");
}

export function notFound(
  message = "No se encontró el recurso solicitado.",
): GraphQLError {
  return graphqlError(message, "NOT_FOUND");
}

export function unauthenticated(
  message = "Necesitás iniciar sesión.",
): GraphQLError {
  return graphqlError(message, "UNAUTHENTICATED");
}

export function forbidden(
  message = "No tenés permisos para esta operación.",
): GraphQLError {
  return graphqlError(message, "FORBIDDEN");
}

export function tooManyRequests(
  message = "Demasiadas solicitudes. Intentá de nuevo más tarde.",
): GraphQLError {
  return graphqlError(message, "TOO_MANY_REQUESTS");
}

export function internalError(): GraphQLError {
  return graphqlError("Ocurrió un error inesperado.", "INTERNAL_SERVER_ERROR");
}

const STATUS_TO_CODE: Record<number, ErrorCode | undefined> = {
  400: "BAD_USER_INPUT",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  429: "TOO_MANY_REQUESTS",
};

export function toGraphQLError(error: unknown): GraphQLError {
  if (error instanceof GraphQLError) {
    return error;
  }

  if (typeof error !== "object" || error === null) {
    return internalError();
  }

  const candidate = error as Partial<ErrorHttp>;
  const status =
    typeof candidate.status === "number" ? candidate.status : undefined;
  const code = status !== undefined ? STATUS_TO_CODE[status] : undefined;

  if (code === undefined) {
    return internalError();
  }

  const message =
    typeof candidate.message === "string"
      ? candidate.message
      : "Ocurrió un error inesperado.";

  return graphqlError(message, code);
}