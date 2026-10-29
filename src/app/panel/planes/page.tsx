import { Pencil, Plus, Tag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requirePageAccess } from "@/features/auth/server/session";
import { TogglePlanActiveButton } from "@/features/plans/components/toggle-plan-active-button";
import { durationLabel, frequencyText } from "@/features/plans/domain/frequency";
import { listPlans } from "@/features/plans/server/queries";
import { formatCOP } from "@/shared/lib/format";
import { PageHeader } from "@/shared/layout/page-header";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";

export const metadata: Metadata = { title: "Planes" };

export default async function PlansPage({ searchParams }: { searchParams: Promise<{ creado?: string }> }) {
  await requirePageAccess("/panel/planes");
  const [plans, { creado }] = await Promise.all([listPlans(), searchParams]);

  return (
    <>
      <PageHeader
        title="Planes"
        description="El catálogo del gimnasio. Los públicos se ven en el sitio web; los especiales solo se asignan desde el panel."
        actions={
          <Button asChild>
            <Link href="/panel/planes/nuevo">
              <Plus aria-hidden />
              Nuevo plan
            </Link>
          </Button>
        }
      />

      {creado && (
        <p role="status" className="mb-4 rounded-lg border border-success/40 bg-success-soft px-4 py-3 text-sm text-success">
          Plan creado. Si es público y está activo, ya aparece en el sitio web.
        </p>
      )}

      <ul className="grid gap-3">
        {plans.map((plan) => (
          <li key={plan.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid min-w-0 gap-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {plan.nombre}
                <Badge tone={plan.publico ? "success" : "neutral"}>{plan.publico ? "Público" : "Especial"}</Badge>
                {plan.destacado && <Badge tone="warning">Recomendado</Badge>}
                {!plan.activo && <Badge tone="danger">Inactivo</Badge>}
              </p>
              <p className="tabular text-sm">
                {formatCOP(plan.precio)} <span className="text-muted-foreground">/ {durationLabel(plan.duracion_meses)}</span>
                {plan.cupo_personas === 2 && <span className="text-muted-foreground"> · 2 personas</span>}
              </p>
              <p className="text-sm text-muted-foreground">
                {frequencyText({ frecuencia: plan.frecuencia, dias_por_semana: plan.dias_por_semana, horarios: plan.horarios })}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href={`/panel/planes/${plan.id}`}>
                  <Pencil aria-hidden />
                  Editar
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href={`/panel/planes/${plan.id}/precio`}>
                  <Tag aria-hidden />
                  Precio a socios
                </Link>
              </Button>
              <TogglePlanActiveButton id={plan.id} active={plan.activo} name={plan.nombre} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
