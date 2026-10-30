import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requirePageAccess } from "@/features/auth/server/session";
import { MemberForm } from "@/features/members/components/member-form";
import { createMember } from "@/features/members/server/actions";
import { PageHeader } from "@/shared/layout/page-header";
import { Card, CardContent } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Nuevo socio" };

export default async function NewMemberPage() {
  await requirePageAccess("/panel/socios/nuevo");
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/panel/socios" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Socios
      </Link>
      <PageHeader title="Nuevo socio" description="Nombre, celular y documento son obligatorios. Después de guardar puedes asignarle un plan." />
      <Card>
        <CardContent className="pt-5">
          <MemberForm action={createMember} submitLabel="Registrar socio" requireDocument />
        </CardContent>
      </Card>
    </div>
  );
}
