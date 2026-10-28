// Tipos de la base de datos. Escritos a mano a partir de supabase/migrations; con Supabase local
// corriendo, regenéralos con `npm run db:types` (el resultado debe ser equivalente).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamps = { creado_en: string };

export type RolUsuario = "admin" | "recepcion";
export type OrigenRegistro = "manual" | "importacion";
export type EstadoSocio = "activo" | "por_vencer" | "vencido" | "sin_plan";

export type SocioRow = {
  id: string;
  nombre: string;
  telefono: string;
  rh: string | null;
  eps: string | null;
  edad: number | null;
  convenio: boolean;
  id_huella: string | null;
  activo: boolean;
  autoriza_datos: boolean;
  autoriza_datos_fecha: string | null;
  autoriza_whatsapp: boolean;
  notas: string | null;
  origen: OrigenRegistro;
  creado_por: string | null;
  fecha_registro: string;
  actualizado_en: string;
}

type SocioInsert = Partial<SocioRow> & { nombre: string; telefono: string };

export type PerfilRow = {
  id: string;
  nombre: string;
  rol: RolUsuario;
  activo: boolean;
  creado_en: string;
  actualizado_en: string;
}

export type PlanRow = Timestamps & {
  id: string;
  nombre: string;
  precio: number;
  duracion_dias: number;
  cupo_personas: number;
  max_ingresos_semana: number | null;
  activo: boolean;
  orden: number;
}

export type MedidaRow = Timestamps & {
  id: string;
  socio_id: string;
  peso_kg: number;
  fecha: string;
  creado_por: string | null;
}

export type MembresiaRow = Timestamps & {
  id: string;
  plan_id: string;
  fecha_inicio: string;
  fecha_vencimiento: string;
  estado_pago: "pagado" | "pendiente" | "migrada";
  origen: OrigenRegistro;
  creado_por: string | null;
}

export type ImportacionRow = {
  id: string;
  archivo: string;
  filas_total: number;
  creados: number;
  actualizados: number;
  omitidos: number;
  con_error: number;
  realizado_por: string | null;
  fecha: string;
}

export type SocioEstadoRow = SocioRow & {
  peso_kg: number | null;
  membresia_id: string | null;
  plan_nombre: string | null;
  fecha_inicio: string | null;
  fecha_vencimiento: string | null;
  estado: EstadoSocio;
  dias_para_vencer: number | null;
}

type Table<Row, Insert = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      perfiles: Table<PerfilRow, Partial<PerfilRow> & { id: string; nombre: string }>;
      socios: Table<SocioRow, SocioInsert>;
      medidas: Table<MedidaRow, Partial<MedidaRow> & { socio_id: string; peso_kg: number }>;
      planes: Table<PlanRow, Partial<PlanRow> & { nombre: string; precio: number; duracion_dias: number }>;
      membresias: Table<MembresiaRow, Partial<MembresiaRow> & { plan_id: string; fecha_inicio: string; fecha_vencimiento: string }>;
      membresia_socios: Table<{ membresia_id: string; socio_id: string }>;
      importaciones: Table<ImportacionRow, Partial<ImportacionRow> & { archivo: string }>;
      configuracion: Table<{ clave: string; valor: Json; actualizado_en: string }>;
    };
    Views: {
      socios_estado: { Row: SocioEstadoRow; Relationships: [] };
    };
    Functions: {
      es_admin: { Args: Record<string, never>; Returns: boolean };
      es_staff: { Args: Record<string, never>; Returns: boolean };
      importar_socios: {
        Args: { p_archivo: string; p_filas: Json; p_duplicados?: string; p_con_error?: number };
        Returns: ImportacionRow;
      };
    };
    Enums: { rol_usuario: RolUsuario };
    CompositeTypes: Record<string, never>;
  };
}
