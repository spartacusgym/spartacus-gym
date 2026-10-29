import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requirePageAccess } from "@/features/auth/server/session";
import { PlanForm } from "@/features/plans/components/plan-form";
import { listPlans } from "@/features/plans/server/queries";
import { PageHeader } from "@/shared/layout/page-header";
import { Card, CardContent } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Editar plan" };

export default async function EditPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePageAccess(`/panel/planes/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();

  const plan = (await listPlans()).find((p) => p.id === id);
  if (!plan) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/panel/planes" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Planes
      </Link>
      <PageHeader
        title={plan.nombre}
        description={
          <>
            Cambiar el precio de un plan no cambia el de las membresías ya asignadas. Para subirlo a los socios actuales usa{" "}
            <Link href={`/panel/planes/${plan.id}/precio`} className="font-medium text-primary underline-offset-4 hover:underline">
              Precio a socios
            </Link>
            .
          </>
        }
      />
      <Card>
        <CardContent className="pt-5">
          <PlanForm plan={plan} />
        </CardContent>
      </Card>
    </div>
  );
}
