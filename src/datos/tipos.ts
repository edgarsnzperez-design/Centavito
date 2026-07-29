/**
 * Modelo de datos. El mismo esquema vive en IndexedDB (Dexie) y en Postgres
 * (Supabase); por eso los nombres de campo son snake_case.
 *
 * Dos decisiones que conviene tener presentes:
 *
 *  · `monto` siempre es POSITIVO. El signo lo determina `tipo`. Guardar un
 *    monto con signo además del tipo permitiría estados imposibles (un gasto
 *    de +500) que después hay que andar defendiendo en cada cálculo.
 *
 *  · Los borrados son suaves (`borrado_en`). Sin eso, un borrado hecho sin
 *    conexión no tendría manera de propagarse al resto de dispositivos.
 */

export type TipoMovimiento = 'gasto' | 'ingreso';
export type TipoCuenta = 'ahorro' | 'credito' | 'efectivo';
export type FormatoExport = 'xlsx' | 'csv';

/** Marca de sincronía local: 1 = hay cambios sin subir. No viaja al servidor. */
export type Pendiente = 0 | 1;

export interface Sincronizable {
  id: string;
  user_id: string;
  creado_en: string;
  actualizado_en: string;
  borrado_en: string | null;
  pendiente: Pendiente;
}

export interface Perfil {
  id: string;
  nombre: string;
  correo: string;
  telefono: string | null;
  moneda: string;
  recordatorio_hora: string | null;
  export_auto: boolean;
  export_formato: FormatoExport;
  export_centavos: boolean;
  /** false hasta que el asistente inicial recoge nombre, correo y teléfono. */
  onboarding_completo: boolean;
  creado_en: string;
  actualizado_en: string;
  pendiente: Pendiente;
}

export interface Cuenta extends Sincronizable {
  nombre: string;
  tipo: TipoCuenta;
  saldo_inicial: number;
  tinte: string;
  corte_dia: number | null;
  orden: number;
}

export interface Categoria extends Sincronizable {
  nombre: string;
  tipo: TipoMovimiento;
  /** Color pleno, para la dona y las barras de progreso. */
  color: string;
  /** Fondo suave del avatar circular. */
  tinte: string;
  /** Color del texto sobre el tinte. */
  tinta_icono: string;
  orden: number;
  archivada: boolean;
}

export interface Movimiento extends Sincronizable {
  /** 'YYYY-MM-DD'. Cadena a propósito: evita los saltos de día por zona horaria. */
  fecha: string;
  titulo: string;
  nota: string | null;
  tipo: TipoMovimiento;
  categoria_id: string | null;
  cuenta_id: string | null;
  /** Siempre positivo. */
  monto: number;
}

export interface Presupuesto extends Sincronizable {
  categoria_id: string;
  /** 'YYYY-MM' */
  periodo: string;
  monto: number;
}

export interface Exportacion extends Sincronizable {
  nombre: string;
  formato: FormatoExport;
  bytes: number;
  generado_en: string;
}

/** Movimiento con sus relaciones ya resueltas, para pintar listas. */
export interface MovimientoResuelto extends Movimiento {
  categoria: Categoria | undefined;
  cuenta: Cuenta | undefined;
}
