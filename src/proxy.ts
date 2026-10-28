import type { NextRequest } from "next/server";
import { isPublicPath, SIGN_IN_PATH } from "@/features/auth/domain/route-access";
import { redirectWithCookies, updateSession } from "@/shared/supabase/proxy";

/**
 * Optimistic check only: refreshes the session and keeps anonymous users out.
 * Role rules and data access are enforced again in pages, actions and RLS.
 */
export async function proxy(request: NextRequest) {
  const { response, isAuthenticated } = await updateSession(request);
  if (!isAuthenticated && !isPublicPath(request.nextUrl.pathname)) {
    return redirectWithCookies(request, response, SIGN_IN_PATH);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|brand/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
