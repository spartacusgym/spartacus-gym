"use client";

import { Globe, Home, ShieldCheck, Tags, Upload, UserX, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/shared/lib/utils";
import { activeHref, type NavItem } from "./nav-items";

const ICONS = { home: Home, users: Users, away: UserX, upload: Upload, shield: ShieldCheck, plans: Tags, site: Globe };

export function MainNav({ items, variant }: { items: NavItem[]; variant: "sidebar" | "bottom" }) {
  const pathname = usePathname();
  const active = activeHref(pathname, items);

  if (variant === "bottom") {
    return (
      <nav aria-label="Principal" className="grid border-t bg-card" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
        {items.map((item) => {
          const Icon = ICONS[item.icon];
          const isActive = item.href === active;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                isActive ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Principal" className="grid gap-1">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const isActive = item.href === active;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors",
              isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className="size-[18px]" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
