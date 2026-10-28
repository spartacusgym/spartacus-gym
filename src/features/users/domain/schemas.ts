import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(8, "Mínimo 8 caracteres.")
  .max(72, "Máximo 72 caracteres.");

export const createStaffSchema = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre.").max(80, "Máximo 80 caracteres."),
  email: z.string().trim().toLowerCase().pipe(z.email("Escribe un correo válido.")),
  rol: z.enum(["admin", "recepcion"], { message: "Elige un rol." }),
  password: passwordSchema,
});

export const resetPasswordSchema = z.object({
  id: z.uuid(),
  password: passwordSchema,
});
