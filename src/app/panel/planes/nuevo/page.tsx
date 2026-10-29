import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requirePageAccess } from "@/features/auth/server/session";
import { PlanForm } from "@/features/plans/components/plan-form";
import { PageHeader } from "@/shared/layout/page-header";
import { Card, CardContent } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Nuevo plan" };

export default async function NewPlanPage() {
  await requirePageAccess("/panel/planes/nuevo");
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/panel/planes" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Planes
      </Link>
      <PageHeader title="Nuevo plan" description="Nombre y precio son obligatorios. Al guardar, el sitio web se actualiza." />
      <Card>
        <CardContent className="pt-5">
          <PlanForm />
        </CardContent>
      </Card>
    </div>
  );
}
