import { z } from "zod";
import { loginIdentifierSchema } from "./login-identifier";

/** `usuario` is what the person typed (a username or an email); parsed, it says which one it was. */
export const signInSchema = z.object({
  usuario: loginIdentifierSchema,
  password: z.string().min(1, "Escribe tu contraseña."),
});
