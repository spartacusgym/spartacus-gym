"use client";

import { Loader2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { WhatsappIcon } from "@/shared/ui/whatsapp-icon";
import { sendReactivation } from "../server/actions";

interface ReactivationButtonProps {
  memberId: string;
  /** Contacted in the last week: muted «Reenviar», still allowed. */
  resend?: boolean;
}

export function ReactivationButton({ memberId, resend = false }: ReactivationButtonProps) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    // The tab opens synchronously (browsers block popups opened after an await) and is pointed at WhatsApp afterwards.
    const tab = window.open("about:blank", "_blank");
    startTransition(async () => {
      const result = await sendReactivation(memberId);
      if (result.status === "success" && result.href && tab) {
        tab.location.href = result.href;
        toast.success(result.message);
        return;
      }
      tab?.close();
      if (result.status === "success" && result.href) window.location.href = result.href;
      else toast.error(result.message ?? "No se pudo preparar el mensaje.");
    });
  }

  return (
    <Button type="button" variant={resend ? "outline" : "default"} onClick={onClick} disabled={pending} className={resend ? "text-muted-foreground" : undefined}>
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <WhatsappIcon />}
      {resend ? "Reenviar" : "Enviar WhatsApp"}
    </Button>
  );
}
