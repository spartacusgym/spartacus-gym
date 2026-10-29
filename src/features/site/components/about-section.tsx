import { ABOUT_REASONS } from "../domain/content";

export function AboutSection({ text }: { text: string }) {
  return (
    <section id="nosotros" className="scroll-mt-20 border-t">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 md:gap-14 lg:px-8 lg:py-20">
        <div className="grid content-start gap-4">
          <h2 className="text-3xl sm:text-4xl">
            <span className="mr-3 inline-block h-6 w-1.5 translate-y-0.5 bg-primary align-baseline sm:h-7" aria-hidden />
            Sobre el gimnasio
          </h2>
          <p className="whitespace-pre-line text-base leading-relaxed text-muted-foreground sm:text-lg">{text}</p>
        </div>
        <ol className="grid gap-4">
          {ABOUT_REASONS.map((reason, index) => (
            <li key={reason.title} className="flex gap-4 rounded-xl border bg-card p-5">
              <span className="font-display text-3xl leading-none text-primary tabular" aria-hidden>
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="grid gap-1">
                <h3 className="text-lg">{reason.title}</h3>
                <p className="text-sm text-muted-foreground">{reason.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
