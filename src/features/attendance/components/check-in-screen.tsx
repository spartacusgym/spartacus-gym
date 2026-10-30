"use client";

import { AlertTriangle, CheckCircle2, CircleX, Eye, EyeOff, Info, Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import logo from "../../../../public/brand/spartacus-logo.png";
import { describeCheckIn, type CheckInOutcome, type CheckInTone } from "../domain/check-in";
import { registerCheckIn } from "../server/actions";

/** Seconds the result stays on screen before the field is ready for the next person. */
const RESULT_SECONDS = 8;
const MAX_DIGITS = 12;

const TONE: Record<CheckInTone, { icon: typeof CheckCircle2; text: string; panel: string }> = {
  success: { icon: CheckCircle2, text: "text-success", panel: "border-success/50 bg-success-soft" },
  info: { icon: Info, text: "text-primary", panel: "border-primary/50 bg-warning-soft" },
  warning: { icon: AlertTriangle, text: "text-orange", panel: "border-orange/50 bg-orange-soft" },
  danger: { icon: CircleX, text: "text-danger", panel: "border-danger/50 bg-danger-soft" },
};

/** Kiosk screen: a masked field for the national ID and a large result that clears itself. */
export function CheckInScreen() {
  const [document, setDocument] = useState("");
  const [sending, setSending] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [outcome, setOutcome] = useState<CheckInOutcome | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // A ref, not state: it blocks a second submit even before React has re-rendered the disabled button.
  const busy = useRef(false);

  // Back to the empty field once the result has been up for a while.
  useEffect(() => {
    if (!outcome) return;
    const timer = window.setTimeout(() => setOutcome(null), RESULT_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [outcome]);

  // Safety net: however the press ends (finger lifted elsewhere, window loses focus), the digits are masked again.
  useEffect(() => {
    if (!reveal) return;
    const hide = () => setReveal(false);
    window.addEventListener("pointerup", hide);
    window.addEventListener("pointercancel", hide);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("pointerup", hide);
      window.removeEventListener("pointercancel", hide);
      window.removeEventListener("blur", hide);
    };
  }, [reveal]);

  // The field takes the focus again whenever it is shown, so the next person can type right away.
  useEffect(() => {
    if (!outcome && !sending) inputRef.current?.focus();
  }, [outcome, sending]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || document.length === 0) return;
    busy.current = true;
    const value = document;
    // The ID leaves the screen at once, not when the answer arrives.
    setDocument("");
    setReveal(false);
    setSending(true);
    try {
      setOutcome(await registerCheckIn(value));
    } catch {
      // The server could not be reached at all.
      setOutcome({ resultado: "error_servidor" });
    } finally {
      setSending(false);
      busy.current = false;
    }
  }

  return (
    <div className="grid w-full justify-items-center gap-8 text-center">
      <Image src={logo} alt="Spartacus Gym" priority className="h-auto w-36 sm:w-44" />

      {outcome ? (
        <Result outcome={outcome} onDismiss={() => setOutcome(null)} />
      ) : (
        <form onSubmit={onSubmit} className="grid w-full gap-6" noValidate>
          <div className="grid gap-2">
            <h1 className="text-4xl leading-tight sm:text-5xl">Registra tu ingreso</h1>
            <p className="text-lg text-muted-foreground">Escribe tu número de documento</p>
          </div>
          <div className="grid gap-2">
            <label htmlFor="documento" className="sr-only">
              Número de documento
            </label>
            {/* type="password" masks the digits so nobody reads the ID over a shoulder; the attributes keep password managers out.
                The digits show only while the eye is held down, so a typo can be checked without leaving them on screen. */}
            <div className="relative">
            <input
              ref={inputRef}
              id="documento"
              name="documento"
              type={reveal ? "text" : "password"}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={MAX_DIGITS}
              data-1p-ignore
              data-lpignore="true"
              data-bwignore
              data-form-type="other"
              value={document}
              onChange={(event) => setDocument(event.target.value.replace(/\D/g, "").slice(0, MAX_DIGITS))}
              disabled={sending}
              className="h-20 w-full rounded-xl border border-input bg-muted px-20 text-center text-4xl tracking-[0.4em] text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60"
            />
            <button
              type="button"
              aria-label="Mantén presionado para ver el documento"
              aria-pressed={reveal}
              disabled={sending}
              // Keeps the focus (and the on-screen keypad) in the field while the eye is pressed.
              onPointerDown={(event) => {
                event.preventDefault();
                setReveal(true);
              }}
              onPointerUp={() => setReveal(false)}
              onPointerLeave={() => setReveal(false)}
              onPointerCancel={() => setReveal(false)}
              onContextMenu={(event) => event.preventDefault()}
              onKeyDown={(event) => {
                if (event.key === " " || event.key === "Enter") {
                  event.preventDefault();
                  setReveal(true);
                }
              }}
              onKeyUp={() => setReveal(false)}
              onBlur={() => setReveal(false)}
              className="absolute right-3 top-1/2 grid size-14 -translate-y-1/2 touch-none select-none place-items-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            >
              {reveal ? <EyeOff className="size-7" aria-hidden /> : <Eye className="size-7" aria-hidden />}
            </button>
            </div>
          </div>
          <Button type="submit" size="lg" disabled={sending || document.length === 0} className="h-16 w-full text-xl">
            {sending && <Loader2 className="size-6 animate-spin" aria-hidden />}
            {sending ? "Verificando…" : "Registrar ingreso"}
          </Button>
          <p className="text-sm text-muted-foreground">¿Tienes dudas? Acércate a recepción.</p>
          <p className="text-xs text-muted-foreground">
            Tus datos se tratan según nuestra{" "}
            <Link href="/politica-de-datos" className="underline underline-offset-4 hover:text-foreground">
              política de datos personales
            </Link>
            .
          </p>
        </form>
      )}
    </div>
  );
}

function Result({ outcome, onDismiss }: { outcome: CheckInOutcome; onDismiss: () => void }) {
  const view = describeCheckIn(outcome);
  const { icon: Icon, text, panel } = TONE[view.tone];

  return (
    <div role="status" aria-live="assertive" className={cn("grid w-full gap-5 overflow-hidden rounded-2xl border p-6 pb-8 sm:p-8", panel)}>
      <Icon className={cn("mx-auto size-20", text)} aria-hidden />
      <div className="grid gap-3">
        <p className="font-display text-3xl uppercase leading-tight tracking-wide sm:text-4xl">{view.title}</p>
        {view.lines.map((line) => (
          <p key={line} className="text-lg text-foreground/90 sm:text-xl">
            {line}
          </p>
        ))}
      </div>
      <Button type="button" variant="outline" size="lg" onClick={onDismiss} className="mx-auto h-14 w-full border-foreground/40 text-lg sm:w-auto sm:px-10">
        Listo
      </Button>
      <div aria-hidden className="-mx-6 -mb-8 mt-2 h-1.5 bg-background/40 sm:-mx-8">
        <div className="h-full origin-left bg-primary" style={{ animation: `drain ${RESULT_SECONDS}s linear forwards` }} />
      </div>
    </div>
  );
}
