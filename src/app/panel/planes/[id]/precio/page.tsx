import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requirePageAccess } from "@/features/auth/server/session";
import { PlanPriceForm } from "@/features/memberships/components/plan-price-form";
import { listPlanMembershipsForPricing } from "@/features/memberships/server/pricing-queries";
import { listPlans } from "@/features/plans/server/queries";
import { todayInBogota } from "@/shared/lib/format";
import { PageHeader } from "@/shared/layout/page-header";

export const metadata: Metadata = { title: "Precio a las membresías" };

export default async function PlanPricePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // /panel/planes is administrator-only, and so is everything under it.
  await requirePageAccess(`/panel/planes/${id}/precio`);
  if (!z.uuid().safeParse(id).success) notFound();

  const plan = (await listPlans()).find((p) => p.id === id);
  if (!plan) notFound();
  const memberships = await listPlanMembershipsForPricing(id);

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/panel/planes" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Planes
      </Link>
      <PageHeader
        title={`Precio de ${plan.nombre}`}
        description="Aplica un precio nuevo a las membresías activas de este plan. Los pagos ya registrados no cambian y puedes dejar fuera a quien deba conservar su precio."
      />
      <PlanPriceForm
        plan={{ id: plan.id, nombre: plan.nombre, precio: plan.precio, duracion_meses: plan.duracion_meses }}
        memberships={memberships}
        today={todayInBogota()}
      />
    </div>
  );
}
