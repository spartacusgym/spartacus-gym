import type { Role } from "@/features/auth/domain/route-access";

export interface NavItem {
  href: string;
  label: string;
  icon: "home" | "users" | "upload" | "shield";
  adminOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Inicio", icon: "home" },
  { href: "/socios", label: "Socios", icon: "users" },
  { href: "/socios/importar", label: "Importar", icon: "upload", adminOnly: true },
  { href: "/usuarios", label: "Usuarios", icon: "shield", adminOnly: true },
];

export function navFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.adminOnly || role === "admin");
}

/** Most specific match wins, so /socios/importar does not also light up /socios. */
export function activeHref(pathname: string, items: NavItem[]): string | null {
  const matches = items.filter((i) => (i.href === "/" ? pathname === "/" : pathname === i.href || pathname.startsWith(`${i.href}/`)));
  return matches.sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}
