import { getAdminSession } from "@/features/auth/server/session";
import { buildTemplate } from "@/features/member-import/server/spreadsheet";
import { createServerSupabase } from "@/shared/supabase/server";

export async function GET() {
  if (!(await getAdminSession())) return new Response("No autorizado", { status: 403 });

  const supabase = await createServerSupabase();
  const { data: plans } = await supabase.from("planes").select("nombre").eq("activo", true).order("orden");
  const file = buildTemplate((plans ?? []).map((p) => p.nombre));

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="plantilla-socios-spartacus.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
