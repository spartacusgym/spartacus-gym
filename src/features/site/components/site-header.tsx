"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Button } from "@/shared/ui/button";
import { WhatsappIcon } from "@/shared/ui/whatsapp-icon";
import logo from "../../../../public/brand/spartacus-logo.png";

export interface SiteNavLink {
  href: string;
  label: string;
}

interface SiteHeaderProps {
  links: SiteNavLink[];
  enrollHref: string | null;
}

/** Sticky bar with anchor links to the sections that exist; collapses into a dropdown on phones. */
export function SiteHeader({ links, enrollHref }: SiteHeaderProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    // Fixed over the hero so the translucent blur actually shows the photo (and later the sections) behind it.
    <div className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-background/40 backdrop-blur-md supports-[backdrop-filter]:bg-background/35">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a href="#" aria-label="Spartacus Gym, volver al inicio" className="flex items-center rounded-md">
          <Image src={logo} alt="" className="size-10 w-auto" />
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {link.label}
            </a>
          ))}
          {enrollHref && (
            <Button asChild size="sm" className="ml-2">
              <a href={enrollHref} target="_blank" rel="noopener noreferrer">
                <WhatsappIcon />
                Inscribirme
              </a>
            </Button>
          )}
        </nav>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-expanded={open}
          aria-controls="menu-movil"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </Button>
      </div>

      {open && (
        <nav id="menu-movil" aria-label="Principal" className="border-t border-white/10 bg-background/95 backdrop-blur-md md:hidden">
          <ul className="mx-auto grid w-full max-w-6xl gap-1 px-4 py-3 sm:px-6">
            {links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center rounded-md px-3 text-base font-medium hover:bg-accent"
                >
                  {link.label}
                </a>
              </li>
            ))}
            {enrollHref && (
              <li className="pt-1">
                <Button asChild size="lg" className="w-full">
                  <a href={enrollHref} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
                    <WhatsappIcon className="size-5" />
                    Quiero inscribirme
                  </a>
                </Button>
              </li>
            )}
          </ul>
        </nav>
      )}
    </div>
  );
}
