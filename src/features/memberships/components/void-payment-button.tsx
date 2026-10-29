"use client";

import { Ban, Loader2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { voidPayment } from "../server/actions";

export function VoidPaymentButton({ paymentId, label }: { paymentId: string; label: string }) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    // null = the administrator closed the box; an empty answer is allowed (the reason is optional).
    const reason = window.prompt(`Anular el pago de ${label}. Queda la traza, pero deja de contar. Motivo (opcional):`);
    if (reason === null) return;
    startTransition(async () => {
      const result = await voidPayment(paymentId, reason.trim() || null);
      if (result.status === "success") toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <Button type="button" variant="ghost" size="sm" onClick={onClick} disabled={pending} className="text-danger hover:text-danger">
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Ban aria-hidden />}
      Anular
    </Button>
  );
}
