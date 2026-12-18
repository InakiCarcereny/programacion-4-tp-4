import { z } from "zod";

import { badUserInput } from "./errors";

const MENSAJE_ID = "El id debe ser un número entero positivo.";

export function validar<T>(esquema: z.ZodType<T>, entrada: unknown): T {
  const resultado = esquema.safeParse(entrada);

  if (!resultado.success) {
    const primerMensaje = resultado.error.issues[0]?.message;
    throw badUserInput(
      typeof primerMensaje === "string" && primerMensaje.length > 0
        ? primerMensaje
        : "Los datos enviados no son válidos.",
    );
  }

  return resultado.data;
}

export const idPositivo = z.coerce
  .number(MENSAJE_ID)
  .int(MENSAJE_ID)
  .positive(MENSAJE_ID);

export function enteroEntre(minimo: number, maximo: number) {
  const mensaje = `El valor debe ser un número entero entre ${minimo} y ${maximo}.`;

  return z
    .number()
    .int("El valor debe ser un número entero.")
    .min(minimo, mensaje)
    .max(maximo, mensaje);
}

export function textoEntre(minimo: number, maximo: number) {
  const mensaje = `El texto debe tener entre ${minimo} y ${maximo} caracteres.`;

  return z
    .string()
    .trim()
    .min(minimo, mensaje)
    .max(maximo, mensaje);
}