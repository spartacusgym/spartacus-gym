"use client";

import { Loader2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { WhatsappIcon } from "@/shared/ui/whatsapp-icon";
import { sendWelcome } from "../server/actions";

interface WelcomeButtonProps {
  memberId: string;
  memberName: string;
  authorizesWhatsapp: boolean;
  /** Highlights the button right after the first membership, as the panel suggests (PRD M10). */
  suggested?: boolean;
}

export function WelcomeButton({ memberId, memberName, authorizesWhatsapp, suggested = false }: WelcomeButtonProps) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    if (!authorizesWhatsapp && !window.confirm(`${memberName} no ha autorizado mensajes por WhatsApp. ¿Abrir el chat de todos modos?`)) return;

    // The tab opens synchronously (browsers block popups opened after an await) and is pointed at WhatsApp afterwards.
    const tab = window.open("about:blank", "_blank");
    startTransition(async () => {
      const result = await sendWelcome(memberId);
      if (result.status === "success" && result.href && tab) {
        tab.location.href = result.href;
        toast.success(result.message);
        return;
      }
      tab?.close();
      if (result.status === "success" && result.href) window.location.href = result.href;
      else toast.error(result.message ?? "No se pudo preparar la bienvenida.");
    });
  }

  return (
    <Button type="button" variant={suggested ? "default" : "outline"} onClick={onClick} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <WhatsappIcon />}
      Enviar bienvenida
    </Button>
  );
}
