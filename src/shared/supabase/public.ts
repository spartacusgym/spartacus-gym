import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabasePublishableKey, supabaseUrl } from "./env";

/**
 * Anonymous client with no cookies, for the public website. Reading no cookies keeps the page prerenderable, and RLS
 * only lets this role see public plans and the site content.
 */
export function createPublicSupabase() {
  return createClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
