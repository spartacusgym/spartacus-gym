import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requirePageAccess } from "@/features/auth/server/session";
import { ImportWizard } from "@/features/member-import/components/import-wizard";
import { PageHeader } from "@/shared/layout/page-header";
import { createServerSupabase } from "@/shared/supabase/server";

export const metadata: Metadata = { title: "Importar socios" };

export default async function ImportMembersPage() {
  await requirePageAccess("/panel/socios/importar");
  const supabase = await createServerSupabase();
  const { data: plans } = await supabase.from("planes").select("id, nombre, duracion_meses").eq("activo", true).order("orden");

  return (
    <>
      <Link href="/panel/socios" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Socios
      </Link>
      <PageHeader
        title="Importar socios"
        description="Carga tu planilla de Excel (.xlsx o .xls) o un .csv. Nada se guarda hasta que confirmes."
      />
      <ImportWizard plans={plans ?? []} />
    </>
  );
}
