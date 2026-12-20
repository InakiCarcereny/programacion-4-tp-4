import { z } from "zod";

import { textoEntre } from "../validation";

export const loginSchema = z.object({
  username: textoEntre(1, 50),
  password: z
    .string()
    .min(1, "La contraseña es obligatoria.")
    .max(128, "La contraseña no puede superar los 128 caracteres."),
});

export type LoginInput = z.infer<typeof loginSchema>;
