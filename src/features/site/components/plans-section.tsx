import { Check, Clock, Users } from "lucide-react";
import { formatCOP } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import type { PublicPlan } from "../server/queries";
import { planInterestMessage, whatsappLink } from "../domain/whatsapp";

interface PlansSectionProps {
  plans: PublicPlan[];
  whatsapp: string | null;
}

export function PlansSection({ plans, whatsapp }: PlansSectionProps) {
  return (
    <section id="planes" className="scroll-mt-20 border-t bg-muted">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mb-10 grid gap-2">
          <h2 className="text-3xl sm:text-4xl">
            <span className="mr-3 inline-block h-6 w-1.5 translate-y-0.5 bg-primary align-baseline sm:h-7" aria-hidden />
            Planes
          </h2>
          <p className="text-muted-foreground">Elige el que va con tu ritmo.</p>
        </div>

        {plans.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card px-5 py-10 text-center text-muted-foreground">
            Pronto publicaremos nuestros planes.{whatsapp ? " Escríbenos por WhatsApp y te contamos." : ""}
          </p>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <PlanCard key={plan.id} plan={plan} href={whatsappLink(whatsapp, planInterestMessage(plan.nombre))} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function PlanCard({ plan, href }: { plan: PublicPlan; href: string | null }) {
  return (
    <li
      className={cn(
        "relative flex flex-col gap-4 rounded-xl border bg-card p-6",
        plan.destacado && "border-primary ring-1 ring-primary/60",
      )}
    >
      {plan.destacado && (
        <span className="absolute -top-3 left-6 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-primary-foreground">
          Recomendado
        </span>
      )}
      <h3 className="text-xl">{plan.nombre}</h3>
      <p className="flex items-baseline gap-2">
        <span className="font-display text-4xl text-primary tabular">{formatCOP(plan.precio)}</span>
        <span className="text-sm text-muted-foreground">/ {plan.periodo}</span>
      </p>
      <ul className="grid gap-1.5 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <Clock className="size-4 shrink-0 text-foreground" aria-hidden />
          <span>{plan.frecuencia}</span>
        </li>
        {plan.cupo_personas === 2 && (
          <li className="flex items-center gap-2">
            <Users className="size-4 shrink-0 text-foreground" aria-hidden />
            <span>Para 2 personas</span>
          </li>
        )}
      </ul>
      {plan.descripcion && <p className="text-sm">{plan.descripcion}</p>}
      {plan.beneficios.length > 0 && (
        <ul className="grid gap-2 text-sm">
          {plan.beneficios.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      )}
      {href && (
        <Button asChild variant={plan.destacado ? "default" : "outline"} className="mt-auto">
          <a href={href} target="_blank" rel="noopener noreferrer">
            Me interesa<span className="sr-only">: {plan.nombre}</span>
          </a>
        </Button>
      )}
    </li>
  );
}
