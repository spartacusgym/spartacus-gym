import { ArrowUpRight } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { WhatsappIcon } from "@/shared/ui/whatsapp-icon";

interface ContactSectionProps {
  whatsappHref: string | null;
  instagram: string | null;
  facebook: string | null;
}

export function ContactSection({ whatsappHref, instagram, facebook }: ContactSectionProps) {
  return (
    <section id="contacto" className="scroll-mt-20 border-t bg-muted">
      <div className="mx-auto grid w-full max-w-6xl justify-items-center gap-6 px-4 py-16 text-center sm:px-6 lg:px-8 lg:py-20">
        <h2 className="text-3xl sm:text-4xl">¿Listo para empezar?</h2>
        {whatsappHref && (
          <>
            <p className="max-w-md text-muted-foreground">Escríbenos por WhatsApp: resolvemos tus dudas y te dejamos inscrito.</p>
            <Button asChild size="lg" className="h-14 w-full px-8 text-lg sm:w-auto">
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                <WhatsappIcon className="size-6" />
                Escríbenos por WhatsApp
              </a>
            </Button>
          </>
        )}
        {(instagram || facebook) && (
          <div className="flex flex-wrap justify-center gap-3">
            {instagram && (
              <Button asChild variant="outline">
                <a href={instagram} target="_blank" rel="noopener noreferrer">
                  Instagram
                  <ArrowUpRight aria-hidden />
                </a>
              </Button>
            )}
            {facebook && (
              <Button asChild variant="outline">
                <a href={facebook} target="_blank" rel="noopener noreferrer">
                  Facebook
                  <ArrowUpRight aria-hidden />
                </a>
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
