import "@fontsource-variable/inter";
import "@fontsource/oswald/500.css";
import "@fontsource/oswald/600.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { siteUrl } from "@/shared/lib/site-url";
import { Toaster } from "@/shared/ui/sonner";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "Spartacus Gym", template: "%s · Spartacus Gym" },
  description: "Conoce los planes de Spartacus Gym y escríbenos por WhatsApp para inscribirte.",
};

export const viewport: Viewport = {
  themeColor: "#141414",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-CO">
      <body className="min-h-dvh">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
