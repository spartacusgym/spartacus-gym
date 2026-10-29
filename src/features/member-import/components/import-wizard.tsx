"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { formatPhone } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { NativeSelect } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import { IMPORT_FIELDS, autoMapColumns, missingRequired, type ColumnMapping, type ImportFieldKey } from "../domain/fields";
import { ACCEPT_ATTRIBUTE, MAX_FILE_BYTES, MAX_ROWS, hasAcceptedExtension } from "../domain/limits";
import { summarize, validateRows, type PlanOption, type ValidatedRow } from "../domain/validate";
import { commitImport, findExistingPhones, readImportFile, type CommitResult, type ReadFileResult } from "../server/actions";

type LoadedFile = Extract<ReadFileResult, { ok: true }>;
type Step = 1 | 2 | 3 | 4;
type Filter = "all" | "ready" | "warning" | "error" | "existing";

const STEPS = ["Subir archivo", "Asignar columnas", "Revisar", "Resultado"] as const;
const PREVIEW_LIMIT = 300;

export function ImportWizard({ plans }: { plans: PlanOption[] }) {
  const [step, setStep] = useState<Step>(1);
  const [file, setFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState<LoadedFile | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [existing, setExisting] = useState<Set<string>>(new Set());
  const [duplicates, setDuplicates] = useState<"omitir" | "actualizar">("omitir");
  const [result, setResult] = useState<Extract<CommitResult, { ok: true }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function reset() {
    setStep(1);
    setFile(null);
    setLoaded(null);
    setMapping(null);
    setExisting(new Set());
    setDuplicates("omitir");
    setResult(null);
    setError(null);
  }

  function load(selected: File, sheet?: string) {
    setError(null);
    if (!hasAcceptedExtension(selected.name)) return setError("Formato no soportado. Usa un archivo .xlsx, .xls o .csv.");
    if (selected.size > MAX_FILE_BYTES) return setError("El archivo supera 5 MB.");

    const formData = new FormData();
    formData.set("file", selected);
    if (sheet) formData.set("sheet", sheet);
    startTransition(async () => {
      const response = await readImportFile(formData);
      if (!response.ok) return setError(response.message);
      setFile(selected);
      setLoaded(response);
      setMapping(autoMapColumns(response.headers));
      setStep(2);
    });
  }

  const validated = useMemo(
    () => (loaded && mapping ? validateRows(loaded.rows, mapping, plans) : []),
    [loaded, mapping, plans],
  );

  function goToReview() {
    const phones = validated.flatMap((r) => (r.member ? [r.member.telefono] : []));
    startTransition(async () => {
      setExisting(new Set(await findExistingPhones(phones)));
      setStep(3);
    });
  }

  function confirm() {
    if (!loaded || !mapping) return;
    setError(null);
    startTransition(async () => {
      const response = await commitImport({ fileName: loaded.fileName, rows: loaded.rows, mapping, duplicates });
      if (!response.ok) return setError(response.message);
      setResult(response);
      setStep(4);
    });
  }

  return (
    <div className="grid gap-6">
      <Stepper current={step} />

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
          <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}

      {step === 1 && <UploadStep pending={pending} onFile={(f) => load(f)} />}

      {step === 2 && loaded && mapping && (
        <MappingStep
          loaded={loaded}
          mapping={mapping}
          pending={pending}
          onChange={setMapping}
          onSheet={(sheet) => file && load(file, sheet)}
          onBack={reset}
          onNext={goToReview}
        />
      )}

      {step === 3 && loaded && (
        <ReviewStep
          fileName={loaded.fileName}
          truncated={loaded.truncated}
          rows={validated}
          existing={existing}
          duplicates={duplicates}
          onDuplicates={setDuplicates}
          pending={pending}
          onBack={() => setStep(2)}
          onConfirm={confirm}
        />
      )}

      {step === 4 && result && <ResultStep result={result} onAgain={reset} />}
    </div>
  );
}

function Stepper({ current }: { current: Step }) {
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Pasos de la importación">
      {STEPS.map((label, i) => {
        const n = (i + 1) as Step;
        const state = n < current ? "done" : n === current ? "current" : "todo";
        return (
          <li key={label} aria-current={state === "current" ? "step" : undefined} className="grid gap-2">
            <span
              className={cn(
                "h-1.5 rounded-full",
                state === "todo" ? "bg-secondary" : "bg-primary",
                state === "done" && "opacity-60",
              )}
            />
            <span
              className={cn(
                "text-xs font-medium",
                state === "current" ? "text-foreground" : "text-muted-foreground",
                "hidden sm:block",
              )}
            >
              {n}. {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function UploadStep({ pending, onFile }: { pending: boolean; onFile: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <label
        htmlFor="import-file"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) onFile(dropped);
        }}
        className={cn(
          "flex min-h-64 cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed bg-card p-8 text-center transition-colors",
          dragging ? "border-primary bg-warning-soft" : "border-input hover:border-primary/70",
          pending && "pointer-events-none opacity-70",
        )}
      >
        {pending ? (
          <Loader2 className="size-10 animate-spin text-primary" aria-hidden />
        ) : (
          <span className="grid size-16 place-items-center rounded-full bg-warning-soft">
            <Upload className="size-8 text-primary" aria-hidden />
          </span>
        )}
        <span className="grid gap-1">
          <span className="font-display text-lg uppercase tracking-wide">
            {pending ? "Leyendo archivo…" : "Arrastra tu Excel aquí"}
          </span>
          <span className="text-sm text-muted-foreground">
            o toca para elegirlo · .xlsx, .xls o .csv · máximo 5 MB y {MAX_ROWS.toLocaleString("es-CO")} filas
          </span>
        </span>
        <input
          ref={inputRef}
          id="import-file"
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          className="sr-only"
          disabled={pending}
          onChange={(e) => {
            const selected = e.target.files?.[0];
            if (selected) onFile(selected);
            e.target.value = "";
          }}
        />
      </label>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="size-5 text-primary" aria-hidden />
            ¿Primera vez?
          </CardTitle>
          <CardDescription>
            Descarga la plantilla, pega tus socios y súbela. Si ya tienes tu propia planilla, súbela tal cual: en el
            siguiente paso asignas las columnas.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Button asChild variant="outline">
            <a href="/panel/socios/importar/plantilla" download>
              <Download aria-hidden />
              Descargar plantilla
            </a>
          </Button>
          <ul className="grid gap-1.5 text-sm text-muted-foreground">
            <li>• Obligatorios: nombre y teléfono.</li>
            <li>• Si el teléfono ya existe, eliges omitir o completar datos.</li>
            <li>• No se envían mensajes de bienvenida a los importados.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

interface MappingStepProps {
  loaded: LoadedFile;
  mapping: ColumnMapping;
  pending: boolean;
  onChange: (mapping: ColumnMapping) => void;
  onSheet: (sheet: string) => void;
  onBack: () => void;
  onNext: () => void;
}

function MappingStep({ loaded, mapping, pending, onChange, onSheet, onBack, onNext }: MappingStepProps) {
  const missing = missingRequired(mapping);
  const sample = (index: number | null) => {
    if (index === null) return null;
    const value = loaded.rows.find((r) => r[index] !== null && r[index] !== "")?.[index];
    return value === undefined || value === null ? null : String(value);
  };

  function set(key: ImportFieldKey, value: string) {
    const index = value === "" ? null : Number(value);
    const next = { ...mapping, [key]: index };
    // A column feeds one field only: free it from any other field.
    if (index !== null) {
      for (const field of IMPORT_FIELDS) if (field.key !== key && next[field.key] === index) next[field.key] = null;
    }
    onChange(next);
  }

  const mappedCount = IMPORT_FIELDS.filter((f) => mapping[f.key] !== null).length;

  return (
    <Card>
      <CardHeader className="gap-3 sm:flex sm:flex-row sm:items-end sm:justify-between">
        <div className="grid gap-1.5">
          <CardTitle>Asignar columnas</CardTitle>
          <CardDescription>
            <span className="text-foreground">{loaded.fileName}</span> · {loaded.rows.length.toLocaleString("es-CO")} filas ·
            reconocimos {mappedCount} de {IMPORT_FIELDS.length} campos. Revisa y corrige lo que haga falta.
          </CardDescription>
        </div>
        {loaded.sheetNames.length > 1 && (
          <div className="grid gap-1.5">
            <Label htmlFor="sheet">Hoja</Label>
            <NativeSelect id="sheet" value={loaded.sheetName} disabled={pending} onChange={(e) => onSheet(e.target.value)}>
              {loaded.sheetNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}
      </CardHeader>
      <CardContent className="grid gap-5">
        {loaded.truncated && (
          <p className="flex items-center gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
            El archivo tiene más de {MAX_ROWS.toLocaleString("es-CO")} filas: solo se leerán las primeras.
          </p>
        )}

        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {IMPORT_FIELDS.map((field) => {
            const value = mapping[field.key];
            const example = sample(value);
            return (
              <div key={field.key} className="grid gap-1.5">
                <Label htmlFor={`map-${field.key}`} className="flex items-center gap-2">
                  {field.label}
                  {field.required && <span className="text-xs font-semibold text-primary">Obligatorio</span>}
                </Label>
                <NativeSelect
                  id={`map-${field.key}`}
                  value={value === null ? "" : String(value)}
                  aria-invalid={field.required && value === null}
                  onChange={(e) => set(field.key, e.target.value)}
                >
                  <option value="">— No está en el archivo —</option>
                  {loaded.headers.map((header, i) => (
                    <option key={`${header}-${i}`} value={i}>
                      {header}
                    </option>
                  ))}
                </NativeSelect>
                <p className="truncate text-xs text-muted-foreground">
                  {example ? <>Ej.: {example}</> : value === null ? "Se dejará vacío" : "Columna sin datos"}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-between">
          <Button variant="ghost" onClick={onBack} disabled={pending}>
            <ArrowLeft aria-hidden />
            Otro archivo
          </Button>
          <Button onClick={onNext} disabled={pending || missing.length > 0}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
            {missing.length ? "Asigna nombre y teléfono" : "Revisar filas"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface ReviewStepProps {
  fileName: string;
  truncated: boolean;
  rows: ValidatedRow[];
  existing: Set<string>;
  duplicates: "omitir" | "actualizar";
  onDuplicates: (value: "omitir" | "actualizar") => void;
  pending: boolean;
  onBack: () => void;
  onConfirm: () => void;
}

function ReviewStep({ fileName, rows, existing, duplicates, onDuplicates, pending, onBack, onConfirm }: ReviewStepProps) {
  const [selectedFilter, setFilter] = useState<Filter>("all");
  const counts = summarize(rows);
  const isExisting = (r: ValidatedRow) => Boolean(r.member && existing.has(r.member.telefono));
  const existingCount = rows.filter(isExisting).length;
  const importable = counts.ready + counts.warning - (duplicates === "omitir" ? existingCount : 0);

  const filter: Filter = selectedFilter === "existing" && existingCount === 0 ? "all" : selectedFilter;

  const visible = rows.filter((r) =>
    filter === "all" ? true : filter === "existing" ? isExisting(r) : r.status === filter,
  );

  const tabs: { key: Filter; label: string; count: number; tone: string }[] = [
    { key: "all", label: "Todas", count: counts.total, tone: "text-foreground" },
    { key: "ready", label: "Listas", count: counts.ready, tone: "text-success" },
    { key: "warning", label: "Con advertencias", count: counts.warning, tone: "text-warning" },
    { key: "error", label: "Con errores", count: counts.error, tone: "text-danger" },
    { key: "existing", label: "Ya existen", count: existingCount, tone: "text-orange" },
  ];

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Filas" value={counts.total} />
        <Stat label="Listas" value={counts.ready} tone="text-success" />
        <Stat label="Advertencias" value={counts.warning} tone="text-warning" />
        <Stat label="Errores" value={counts.error} tone="text-danger" />
      </div>

      {existingCount > 0 && (
        <Card>
          <CardContent className="grid gap-3 pt-5">
            <p className="text-sm">
              <span className="font-semibold text-orange">{existingCount}</span>{" "}
              {existingCount === 1 ? "socio del archivo ya existe" : "socios del archivo ya existen"} (mismo teléfono).
              ¿Qué hacemos con ellos?
            </p>
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="sr-only">Socios que ya existen</legend>
              <RadioCard
                checked={duplicates === "omitir"}
                onSelect={() => onDuplicates("omitir")}
                title="Omitirlos"
                description="No se toca nada de los socios existentes."
              />
              <RadioCard
                checked={duplicates === "actualizar"}
                onSelect={() => onDuplicates("actualizar")}
                title="Completar datos vacíos"
                description="Solo se llenan los campos que hoy están vacíos; nada se sobrescribe."
              />
            </fieldset>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-1 overflow-x-auto rounded-lg border bg-card p-1" role="tablist" aria-label="Filtrar filas">
        {tabs
          .filter((t) => t.key !== "existing" || existingCount > 0)
          .map((t) => (
            <button
              key={t.key}
              role="tab"
              type="button"
              aria-selected={filter === t.key}
              onClick={() => setFilter(t.key)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
                filter === t.key ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              <span className={cn("tabular text-xs font-semibold", t.tone)}>{t.count}</span>
            </button>
          ))}
      </div>

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-16">Fila</TableHead>
            <TableHead>Nombre</TableHead>
            <TableHead>Teléfono</TableHead>
            <TableHead className="hidden md:table-cell">Plan</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="hidden lg:table-cell">Detalle</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.slice(0, PREVIEW_LIMIT).map((r) => (
            <TableRow key={r.rowNumber}>
              <TableCell className="tabular text-muted-foreground">{r.rowNumber}</TableCell>
              <TableCell className="font-medium">{r.nombre || "—"}</TableCell>
              <TableCell className="tabular whitespace-nowrap">{r.telefono ? formatPhone(r.telefono) : "—"}</TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">{r.planNombre ?? "—"}</TableCell>
              <TableCell>
                <RowBadge row={r} existing={isExisting(r)} duplicates={duplicates} />
                <p className="mt-1 text-xs text-muted-foreground lg:hidden">{[...r.errors, ...r.warnings].join(" ")}</p>
              </TableCell>
              <TableCell className="hidden max-w-md text-xs text-muted-foreground lg:table-cell">
                {[...r.errors, ...r.warnings].join(" ") || "—"}
              </TableCell>
            </TableRow>
          ))}
          {visible.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                No hay filas en este filtro.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {visible.length > PREVIEW_LIMIT && (
        <p className="text-center text-xs text-muted-foreground">
          Mostrando {PREVIEW_LIMIT} de {visible.length} filas. Se importarán todas.
        </p>
      )}

      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-3 border-t bg-background/95 px-4 py-4 backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:rounded-xl sm:border sm:px-5">
        <Button variant="ghost" onClick={onBack} disabled={pending}>
          <ArrowLeft aria-hidden />
          Columnas
        </Button>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <p className="text-sm text-muted-foreground">
            {fileName} · {counts.error > 0 && <>{counts.error} con error no se importarán · </>}
            <span className="text-foreground">{importable} para importar</span>
          </p>
          <Button onClick={onConfirm} disabled={pending || counts.ready + counts.warning === 0} size="lg">
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Users aria-hidden />}
            {pending ? "Importando…" : `Importar ${importable} socios`}
          </Button>
        </div>
      </div>
    </div>
  );
}

function RowBadge({ row, existing, duplicates }: { row: ValidatedRow; existing: boolean; duplicates: string }) {
  if (row.status === "error")
    return (
      <Badge tone="danger">
        <XCircle aria-hidden />
        Error
      </Badge>
    );
  if (existing)
    return (
      <Badge tone="orange">
        <Users aria-hidden />
        {duplicates === "omitir" ? "Existe · se omite" : "Existe · se completa"}
      </Badge>
    );
  if (row.status === "warning")
    return (
      <Badge tone="warning">
        <AlertTriangle aria-hidden />
        Advertencia
      </Badge>
    );
  return (
    <Badge tone="success">
      <CheckCircle2 aria-hidden />
      Lista
    </Badge>
  );
}

function RadioCard(props: { checked: boolean; onSelect: () => void; title: string; description: string }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors",
        props.checked ? "border-primary bg-warning-soft" : "hover:border-muted-foreground",
      )}
    >
      <input type="radio" name="duplicates" checked={props.checked} onChange={props.onSelect} className="mt-1 accent-primary" />
      <span className="grid gap-0.5">
        <span className="text-sm font-semibold">{props.title}</span>
        <span className="text-xs text-muted-foreground">{props.description}</span>
      </span>
    </label>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("tabular font-display text-3xl", tone)}>{value.toLocaleString("es-CO")}</p>
    </div>
  );
}

function downloadBase64(base64: string, fileName: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

function ResultStep({ result, onAgain }: { result: Extract<CommitResult, { ok: true }>; onAgain: () => void }) {
  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader className="items-center text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-success-soft">
          <CheckCircle2 className="size-8 text-success" aria-hidden />
        </span>
        <CardTitle className="text-2xl">Importación completa</CardTitle>
        <CardDescription>Los socios ya aparecen en el listado con su estado calculado.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Creados" value={result.created} tone="text-success" />
          <Stat label="Completados" value={result.updated} tone="text-primary" />
          <Stat label="Omitidos" value={result.skipped} tone="text-orange" />
          <Stat label="Con error" value={result.rejected} tone="text-danger" />
        </div>
        {result.rejectedFile && (
          <Button variant="outline" onClick={() => downloadBase64(result.rejectedFile!, "socios-no-importados.xlsx")}>
            <Download aria-hidden />
            Descargar filas no importadas
          </Button>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button variant="ghost" onClick={onAgain}>
            <RotateCcw aria-hidden />
            Importar otro archivo
          </Button>
          <Button asChild>
            <Link href="/panel/socios">
              <Users aria-hidden />
              Ver socios
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
