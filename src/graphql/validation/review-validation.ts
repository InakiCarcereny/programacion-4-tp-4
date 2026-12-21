import { z } from "zod";

const MENSAJE_TEXTO = "La reseña debe tener entre 1 y 500 caracteres.";
const MENSAJE_PUNTAJE = "El puntaje debe ser un número entero entre 1 y 5.";

export const createReviewInput = z.object({
  text: z
    .string(MENSAJE_TEXTO)
    .trim()
    .min(1, MENSAJE_TEXTO)
    .max(500, MENSAJE_TEXTO),
  rating: z
    .number(MENSAJE_PUNTAJE)
    .int(MENSAJE_PUNTAJE)
    .min(1, MENSAJE_PUNTAJE)
    .max(5, MENSAJE_PUNTAJE),
});

export type CreateReviewInput = z.infer<typeof createReviewInput>;
