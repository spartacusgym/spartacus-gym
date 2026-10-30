import { z } from "zod";

/**
 * A staff account signs in with a real email (the Auth identity, also used for recovery) or with an optional
 * username stored in `perfiles.usuario`. The sign-in action resolves a username to its email on the server.
 */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9_.-]{2,29}$/;

const USERNAME_MESSAGE = "Usa de 3 a 30 letras minúsculas, números, punto, guion o guion bajo.";
const emailSchema = z.email();

export type LoginIdentifier = { kind: "email"; value: string } | { kind: "username"; value: string };

/** Tells an email from a username (trimmed and lowercased), or returns null when it is neither. */
export function classifyLoginIdentifier(input: string): LoginIdentifier | null {
  const value = input.trim().toLowerCase();
  if (value.includes("@")) return emailSchema.safeParse(value).success ? { kind: "email", value } : null;
  return USERNAME_PATTERN.test(value) ? { kind: "username", value } : null;
}

/** Sign-in field: a username or an email. */
export const loginIdentifierSchema = z
  .string()
  .trim()
  .min(1, "Escribe tu usuario o correo.")
  .transform((value, ctx) => {
    const identifier = classifyLoginIdentifier(value);
    if (!identifier) {
      ctx.addIssue({ code: "custom", message: "Escribe tu usuario o un correo válido." });
      return z.NEVER;
    }
    return identifier;
  });

/** Optional username field of the staff forms: empty means "no username"; otherwise it must follow the pattern. */
export const optionalUsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => value || undefined)
  .pipe(z.string().regex(USERNAME_PATTERN, USERNAME_MESSAGE).optional());
