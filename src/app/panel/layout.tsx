import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SIGN_IN_PATH } from "@/features/auth/domain/route-access";
import { getSession } from "@/features/auth/server/session";
import { AppShell } from "@/shared/layout/app-shell";

/** The internal panel is never indexed; only the public website is. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect(SIGN_IN_PATH);
  return <AppShell session={session}>{children}</AppShell>;
}
