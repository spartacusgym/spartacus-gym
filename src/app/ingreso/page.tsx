import type { Metadata } from "next";
import { CheckInScreen } from "@/features/attendance/components/check-in-screen";

// Public and unlisted: not in the sitemap, not linked from the website, and kept out of search results.
export const metadata: Metadata = { title: "Registro de ingreso", robots: { index: false, follow: false } };

export default function CheckInPage() {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-primary" />
      <div className="relative w-full max-w-md">
        <CheckInScreen />
      </div>
    </main>
  );
}
