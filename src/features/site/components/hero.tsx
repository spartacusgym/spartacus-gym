import Image from "next/image";
import { Button } from "@/shared/ui/button";
import { WhatsappIcon } from "@/shared/ui/whatsapp-icon";
import hero from "../../../../public/brand/spartacus-landing.jpeg";
import logo from "../../../../public/brand/spartacus-logo.png";

interface HeroProps {
  slogan: string;
  enrollHref: string | null;
  showPlansLink: boolean;
}

/**
 * Portada: split layout. The photo has its own block (top on phones, left on wide screens) with no overlay on the
 * subject, and the logo, slogan and main actions sit on solid background beside or below it (PRD §4 M1).
 */
export function Hero({ slogan, enrollHref, showPlansLink }: HeroProps) {
  return (
    <header className="relative isolate overflow-hidden md:grid md:min-h-[604px] md:grid-cols-[1.1fr_1fr] lg:min-h-[664px]">
      <div className="relative h-[56svh] max-h-[500px] min-h-[340px] md:h-auto md:max-h-none">
        <Image
          src={hero}
          alt=""
          fill
          priority
          placeholder="blur"
          sizes="(min-width: 768px) 58vw, 100vw"
          className="object-cover object-[30%_12%] md:object-[left_8%]"
        />
        {/* Only the edge that meets the text fades to the page background, so the subject stays fully visible. */}
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-background to-transparent md:inset-y-0 md:left-auto md:right-0 md:h-auto md:w-1/3 md:bg-gradient-to-l"
        />
      </div>

      <div className="grid content-center justify-items-start gap-5 px-4 pb-12 pt-4 sm:px-6 md:pb-10 md:pt-24 md:pl-2 md:pr-6 lg:pr-12">
        <Image src={logo} alt="Spartacus Gym" priority className="h-auto w-36 sm:w-44 md:w-48" />
        <h1 className="text-4xl leading-[1.05] sm:text-5xl lg:text-6xl">
          <span className="sr-only">Spartacus Gym: </span>
          {slogan}
        </h1>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          {enrollHref && (
            <Button asChild size="lg">
              <a href={enrollHref} target="_blank" rel="noopener noreferrer">
                <WhatsappIcon className="size-5" />
                Quiero inscribirme
              </a>
            </Button>
          )}
          {showPlansLink && (
            <Button asChild size="lg" variant="outline">
              <a href="#planes">Ver planes</a>
            </Button>
          )}
        </div>
      </div>

      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-primary" />
    </header>
  );
}
