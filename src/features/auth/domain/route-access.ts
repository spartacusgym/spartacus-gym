export type Role = "admin" | "recepcion";

export const SIGN_IN_PATH = "/ingresar";
/** Landing page of the signed-in area; `/` is the public website. */
export const HOME_PATH = "/panel";

/** Reachable without a session. Everything else is closed by default and sends anonymous visitors to the login. */
/** `/ingreso` is the self-service check-in screen: members type their ID without signing in. */
export const CHECK_IN_PATH = "/ingreso";
const PUBLIC_PATHS = new Set(["/", SIGN_IN_PATH, CHECK_IN_PATH, "/politica-de-datos", "/robots.txt", "/sitemap.xml"]);

/** Areas only the administrator may open (PRD §4 M3). Everything else in the panel is shared by both roles. */
const ADMIN_ONLY_PATHS = ["/panel/socios/importar", "/panel/usuarios", "/panel/planes", "/panel/sitio"];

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
