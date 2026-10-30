"use client";

import { Loader2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { WhatsappIcon } from "@/shared/ui/whatsapp-icon";
import { sendPaymentReminder } from "../server/actions";

interface PaymentReminderButtonProps {
  memberId: string;
  /** Reminded in the last 3 days: muted «Reenviar», still allowed. */
  resend?: boolean;
}

export function PaymentReminderButton({ memberId, resend = false }: PaymentReminderButtonProps) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    // The tab opens synchronously (browsers block popups opened after an await) and is pointed at WhatsApp afterwards.
    const tab = window.open("about:blank", "_blank");
    startTransition(async () => {
      const result = await sendPaymentReminder(memberId);
      if (result.status === "success" && result.href && tab) {
        tab.location.href = result.href;
        toast.success(result.message);
        return;
      }
      tab?.close();
      if (result.status === "success" && result.href) window.location.href = result.href;
      else toast.error(result.message ?? "No se pudo preparar el recordatorio.");
    });
  }

  return (
    <Button type="button" variant={resend ? "outline" : "default"} onClick={onClick} disabled={pending} className={resend ? "text-muted-foreground" : undefined}>
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <WhatsappIcon />}
      {resend ? "Reenviar" : "Recordar pago"}
    </Button>
  );
}
