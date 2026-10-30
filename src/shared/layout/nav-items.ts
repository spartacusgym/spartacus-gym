import type { Role } from "@/features/auth/domain/route-access";

export interface NavItem {
  href: string;
  label: string;
  icon: "home" | "users" | "away" | "upload" | "shield" | "plans" | "site";
  adminOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/panel", label: "Inicio", icon: "home" },
  { href: "/panel/socios", label: "Socios", icon: "users" },
  { href: "/panel/inactivos", label: "Sin venir", icon: "away" },
  { href: "/panel/socios/importar", label: "Importar", icon: "upload", adminOnly: true },
  { href: "/panel/planes", label: "Planes", icon: "plans", adminOnly: true },
  { href: "/panel/sitio", label: "Sitio", icon: "site", adminOnly: true },
  { href: "/panel/usuarios", label: "Usuarios", icon: "shield", adminOnly: true },
];

export function navFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.adminOnly || role === "admin");
}

/** Most specific match wins, so /panel/socios/importar does not also light up /panel/socios. */
export function activeHref(pathname: string, items: NavItem[]): string | null {
  const matches = items.filter((i) => (i.href === "/panel" ? pathname === "/panel" : pathname === i.href || pathname.startsWith(`${i.href}/`)));
  return matches.sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}
