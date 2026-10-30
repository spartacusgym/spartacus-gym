export const SORT_OPTIONS = ["nombre", "visita_reciente", "visita_antigua"] as const;
export type MemberSort = (typeof SORT_OPTIONS)[number];

export const SORT_LABEL: Record<MemberSort, string> = {
  nombre: "Nombre",
  visita_reciente: "Visita más reciente",
  visita_antigua: "Visita más antigua",
};

export function parseSort(value: string | undefined): MemberSort {
  return (SORT_OPTIONS as readonly string[]).includes(value ?? "") ? (value as MemberSort) : "nombre";
}

/** The «sin venir» filter travels in the URL as `visita=ausentes`. */
export const AWAY_PARAM = "ausentes";

export function parseAway(value: string | undefined): boolean {
  return value === AWAY_PARAM;
}
