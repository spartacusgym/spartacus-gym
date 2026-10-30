import { z } from "zod";
import { optionalUsernameSchema } from "@/features/auth/domain/login-identifier";

export const passwordSchema = z
  .string()
  .min(8, "Mínimo 8 caracteres.")
  .max(72, "Máximo 72 caracteres.");

export const createStaffSchema = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre.").max(80, "Máximo 80 caracteres."),
  /** Real email: it is the Auth identity and the way to recover the password. */
  email: z.string().trim().toLowerCase().pipe(z.email("Escribe un correo válido.")),
  /** Optional username to sign in with instead of the email. */
  usuario: optionalUsernameSchema,
  rol: z.enum(["admin", "recepcion"], { message: "Elige un rol." }),
  password: passwordSchema,
});

export const resetPasswordSchema = z.object({
  id: z.uuid(),
  password: passwordSchema,
});

/** Empty `usuario` removes the username. */
export const setUsernameSchema = z.object({
  id: z.uuid(),
  usuario: optionalUsernameSchema,
});
