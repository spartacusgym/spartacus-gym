import { Clock, MapPin } from "lucide-react";
import { Button } from "@/shared/ui/button";

interface LocationSectionProps {
  schedule: string | null;
  address: string | null;
  mapUrl: string | null;
}

export function LocationSection({ schedule, address, mapUrl }: LocationSectionProps) {
  return (
    <section id="ubicacion" className="scroll-mt-20 border-t">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <h2 className="mb-8 text-3xl sm:text-4xl">
          <span className="mr-3 inline-block h-6 w-1.5 translate-y-0.5 bg-primary align-baseline sm:h-7" aria-hidden />
          Horario y ubicación
        </h2>
        <div className="grid gap-5 md:grid-cols-2">
          {schedule && (
            <div className="grid content-start gap-3 rounded-xl border bg-card p-6">
              <h3 className="flex items-center gap-2 text-lg">
                <Clock className="size-5 text-primary" aria-hidden />
                Horario
              </h3>
              <p className="whitespace-pre-line text-muted-foreground">{schedule}</p>
            </div>
          )}
          {(address || mapUrl) && (
            <div className="grid content-start gap-3 rounded-xl border bg-card p-6">
              <h3 className="flex items-center gap-2 text-lg">
                <MapPin className="size-5 text-primary" aria-hidden />
                Dónde estamos
              </h3>
              {address && <p className="text-muted-foreground">{address}</p>}
              {mapUrl && (
                <Button asChild variant="outline" className="justify-self-start">
                  <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                    Cómo llegar
                  </a>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
