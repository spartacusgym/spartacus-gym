// Tipos de la base de datos. Escritos a mano a partir de supabase/migrations. `npm run db:types` genera
// un archivo con otra forma (sin los alias de este): úsalo solo para comparar y no lo dejes en su lugar.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamps = { creado_en: string };

export type RolUsuario = "admin" | "recepcion";
export type OrigenRegistro = "manual" | "importacion";
export type EstadoSocio = "al_dia" | "por_vencer" | "vencido" | "pendiente_pago" | "sin_membresia";
export type EstadoMembresia = "activa" | "cancelada";
export type MotivoCancelacion = "dejo_de_asistir" | "cambio_de_plan" | "viaje" | "salud" | "precio" | "otro";
export type MetodoPago = "efectivo" | "transferencia" | "bre_b" | "datafono" | "otro" | "migracion";
export type PlanFrecuencia = "todos_los_dias" | "dias_por_semana" | "horario";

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
  duracion_meses: number;
  /** Generada por la base: duracion_meses × 30. No se inserta ni se actualiza. */
  duracion_dias: number;
  cupo_personas: number;
  frecuencia: PlanFrecuencia;
  dias_por_semana: number | null;
  descripcion: string | null;
  beneficios: string[];
  publico: boolean;
  destacado: boolean;
  activo: boolean;
  orden: number;
}

export type PlanHorarioRow = {
  id: string;
  plan_id: string;
  /** 1 = lunes … 7 = domingo. */
  dias: number[];
  /** Hora local, "HH:MM:SS". */
  hora_inicio: string;
  hora_fin: string;
}

export type SitioRow = {
  id: boolean;
  whatsapp: string | null;
  eslogan: string | null;
  sobre_nosotros: string | null;
  horario: string | null;
  direccion: string | null;
  mapa_url: string | null;
  instagram: string | null;
  facebook: string | null;
  actualizado_en: string;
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
  socio_id: string;
  socio_pareja_id: string | null;
  plan_id: string;
  precio: number;
  fecha_inicio: string;
  estado: EstadoMembresia;
  fecha_cancelacion: string | null;
  motivo_cancelacion: MotivoCancelacion | null;
  notas: string | null;
  origen: OrigenRegistro;
  creado_por: string | null;
}

export type PagoRow = Timestamps & {
  id: string;
  membresia_id: string;
  monto: number;
  metodo: MetodoPago;
  referencia: string | null;
  fecha_pago: string;
  periodo_desde: string;
  periodo_hasta: string;
  anulado: boolean;
  anulado_por: string | null;
  anulado_en: string | null;
  motivo_anulacion: string | null;
  registrado_por: string | null;
}

export type MotivoPrecio = "aumento_de_costos" | "descuento" | "acuerdo" | "otro";
export type OrigenPrecio = "asignacion" | "importacion" | "manual" | "masivo";

/** One price of a membership and the date it takes effect; the latest row dated on or before a day is the price in force. */
export type PrecioMembresiaRow = {
  id: string;
  membresia_id: string;
  precio: number;
  vigente_desde: string;
  motivo: MotivoPrecio | null;
  detalle: string | null;
  origen: OrigenPrecio;
  creado_por: string | null;
  creado_en: string;
}

export type MensajeRow = Timestamps & {
  id: string;
  socio_id: string;
  tipo: "bienvenida";
  canal: "whatsapp_manual";
  texto: string;
  enviado_por: string | null;
}

export type PlantillaMensajeRow = {
  tipo: "bienvenida";
  texto: string;
  activa: boolean;
  actualizado_en: string;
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
  plan_id: string | null;
  plan_nombre: string | null;
  precio: number | null;
  fecha_inicio: string | null;
  pagado_hasta: string | null;
  proximo_pago: string | null;
  estado: EstadoSocio;
  /** Negative when the payment is overdue. Null without an active membership or before the first payment. */
  dias_para_pago: number | null;
  /** Always null until there is an attendance source (phase 5). */
  ultima_asistencia: string | null;
}

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      perfiles: Table<PerfilRow, Partial<PerfilRow> & { id: string; nombre: string }>;
      socios: Table<SocioRow, SocioInsert>;
      medidas: Table<MedidaRow, Partial<MedidaRow> & { socio_id: string; peso_kg: number }>;
      planes: Table<
        PlanRow,
        Partial<Omit<PlanRow, "duracion_dias">> & { nombre: string; precio: number },
        Partial<Omit<PlanRow, "duracion_dias">>
      >;
      plan_horarios: Table<PlanHorarioRow, Partial<PlanHorarioRow> & { plan_id: string; dias: number[]; hora_inicio: string; hora_fin: string }>;
      sitio: Table<SitioRow, Partial<SitioRow>, Partial<Omit<SitioRow, "id">>>;
      // Memberships and payments are written only through the database functions (registrar_pago, etc.).
      membresias: Table<MembresiaRow>;
      pagos: Table<PagoRow>;
      // Prices change only through cambiar_precio_membresia / aplicar_precio_plan (administrator).
      precios_membresia: Table<PrecioMembresiaRow>;
      mensajes: Table<MensajeRow, Partial<MensajeRow> & { socio_id: string; tipo: "bienvenida"; texto: string }>;
      plantillas_mensaje: Table<PlantillaMensajeRow, Partial<PlantillaMensajeRow>, Partial<Omit<PlantillaMensajeRow, "tipo">>>;
      importaciones: Table<ImportacionRow, Partial<ImportacionRow> & { archivo: string }>;
      configuracion: Table<{ clave: string; valor: Json; actualizado_en: string }>;
    };
    Views: {
      socios_estado: { Row: SocioEstadoRow; Relationships: [] };
    };
    Functions: {
      es_admin: { Args: Record<string, never>; Returns: boolean };
      es_staff: { Args: Record<string, never>; Returns: boolean };
      guardar_plan: {
        Args: { p_id: string | null; p_plan: Json; p_horarios?: Json };
        Returns: string;
      };
      registrar_pago: {
        Args: { p_membresia: string; p_monto: number; p_metodo: string; p_referencia?: string | null };
        Returns: PagoRow;
      };
      asignar_membresia: {
        Args: {
          p_socio: string;
          p_plan: string;
          p_precio: number;
          p_fecha_inicio: string;
          p_pareja?: string | null;
          p_notas?: string | null;
          p_pago?: Json | null;
        };
        Returns: string;
      };
      cancelar_membresia: { Args: { p_membresia: string; p_fecha: string; p_motivo: string }; Returns: undefined };
      nombres_staff: { Args: { p_ids: string[] }; Returns: { id: string; nombre: string }[] };
      precio_en: { Args: { p_membresia: string; p_fecha: string }; Returns: number | null };
      cambiar_precio_membresia: {
        Args: { p_membresia: string; p_precio: number; p_desde: string; p_motivo: string; p_detalle?: string | null };
        Returns: boolean;
      };
      aplicar_precio_plan: {
        Args: {
          p_plan: string;
          p_precio: number;
          p_desde: string;
          p_excluir?: string[];
          p_actualizar_catalogo?: boolean;
          p_motivo?: string;
          p_detalle?: string | null;
        };
        Returns: Json;
      };
      anular_pago: { Args: { p_pago: string; p_motivo?: string | null }; Returns: undefined };
      importar_socios: {
        Args: { p_archivo: string; p_filas: Json; p_duplicados?: string; p_con_error?: number };
        Returns: ImportacionRow;
      };
    };
    Enums: { rol_usuario: RolUsuario; plan_frecuencia: PlanFrecuencia };
    CompositeTypes: Record<string, never>;
  };
}
