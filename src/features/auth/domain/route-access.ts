export type Role = "admin" | "recepcion";

export const SIGN_IN_PATH = "/ingresar";
export const HOME_PATH = "/";

const PUBLIC_PATHS = new Set([SIGN_IN_PATH]);

/** Areas only the administrator may open (PRD §6). Everything else is shared by both roles. */
const ADMIN_ONLY_PATHS = ["/socios/importar", "/usuarios", "/configuracion"];

function matches(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(pathname);
}

export function canAccess(role: Role, pathname: string): boolean {
  if (role === "admin") return true;
  return !ADMIN_ONLY_PATHS.some((base) => matches(pathname, base));
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrador",
  recepcion: "Recepción",
};
