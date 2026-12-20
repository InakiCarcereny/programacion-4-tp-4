import { z } from "zod";

import { Role } from "../generated";
import { idPositivo } from "../validation";

export const changeUserRoleSchema = z.object({
  userId: idPositivo,
  role: z.enum(Role, "El rol indicado no existe."),
});

const MENSAJE_FECHA =
  "La fecha debe tener formato ISO 8601 (por ejemplo 2024-05-31).";

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FECHA_Y_HORA =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

function esSoloFechaValida(valor: string): boolean {
  if (!SOLO_FECHA.test(valor)) {
    return false;
  }
  const fecha = new Date(`${valor}T00:00:00Z`);
  return (
    !Number.isNaN(fecha.getTime()) &&
    fecha.toISOString().slice(0, 10) === valor
  );
}

function esFechaYHoraValida(valor: string): boolean {
  return FECHA_Y_HORA.test(valor) && !Number.isNaN(Date.parse(valor));
}

const fechaIso = z
  .string()
  .refine(
    (valor) => esSoloFechaValida(valor) || esFechaYHoraValida(valor),
    MENSAJE_FECHA,
  );

const DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Convierte `from`/`to` en un intervalo [desde, hasta). Una fecha sin hora se
 * interpreta en UTC y `to` incluye el día completo; con hora, `to` incluye
 * ese instante.
 */
function aIntervalo(
  from: string | null | undefined,
  to: string | null | undefined,
): { desde: Date | null; hasta: Date | null } {
  const desde = from == null ? null : new Date(esSoloFechaValida(from) ? `${from}T00:00:00Z` : from);
  let hasta: Date | null = null;
  if (to != null) {
    const base = new Date(esSoloFechaValida(to) ? `${to}T00:00:00Z` : to);
    hasta = new Date(base.getTime() + (esSoloFechaValida(to) ? DIA_MS : 1));
  }
  return { desde, hasta };
}

export const originReportSchema = z
  .object({
    from: fechaIso.nullish(),
    to: fechaIso.nullish(),
  })
  .transform(({ from, to }) => aIntervalo(from, to))
  .refine(
    ({ desde, hasta }) =>
      desde === null || hasta === null || desde.getTime() < hasta.getTime(),
    "La fecha inicial no puede ser posterior a la final.",
  );

const REGEX_HOST = /^[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?$/;

export const testConnectionSchema = z.object({
  host: z
    .string()
    .min(1, "El host es obligatorio.")
    .max(253, "El host no puede superar los 253 caracteres.")
    .regex(REGEX_HOST, "Host inválido."),
});
