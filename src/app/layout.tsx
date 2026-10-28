import "@fontsource-variable/inter";
import "@fontsource/oswald/500.css";
import "@fontsource/oswald/600.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Toaster } from "@/shared/ui/sonner";

export const metadata: Metadata = {
  title: { default: "Spartacus Gym", template: "%s · Spartacus Gym" },
  description: "Gestión de socios, planes y asistencia de Spartacus Gym.",
  robots: { index: false, follow: false },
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
