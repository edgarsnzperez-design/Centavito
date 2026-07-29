/**
 * Todo el manejo de fechas es sobre cadenas 'YYYY-MM-DD' y 'YYYY-MM'.
 *
 * Es deliberado: `new Date('2026-07-26')` se interpreta como medianoche UTC,
 * así que en Guatemala (UTC−6) se muestra como el 25 de julio. Un movimiento
 * registrado un día aparecería en otro. Trabajando con cadenas ese error no
 * puede ocurrir.
 */

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

/** 'YYYY-MM-DD' de hoy en la zona horaria del dispositivo. */
export function hoy(): string {
  const d = new Date();
  return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
}

/** 'YYYY-MM' del mes en curso. */
export function periodoActual(): string {
  return periodoDe(hoy());
}

/** 'YYYY-MM-DD' → 'YYYY-MM' */
export function periodoDe(fecha: string): string {
  return fecha.slice(0, 7);
}

/** 'YYYY-MM' → el periodo anterior, cruzando el cambio de año. */
export function periodoAnterior(periodo: string): string {
  const [anio, mes] = partesPeriodo(periodo);
  return mes === 1 ? `${anio - 1}-12` : `${anio}-${dosDigitos(mes - 1)}`;
}

/** 'YYYY-MM' → el periodo siguiente. */
export function periodoSiguiente(periodo: string): string {
  const [anio, mes] = partesPeriodo(periodo);
  return mes === 12 ? `${anio + 1}-01` : `${anio}-${dosDigitos(mes + 1)}`;
}

/** 'YYYY-MM' → 'Julio 2026' */
export function nombrePeriodo(periodo: string): string {
  const [anio, mes] = partesPeriodo(periodo);
  const nombre = MESES[mes - 1] ?? '';
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${anio}`;
}

/** 'YYYY-MM' → 'julio' */
export function nombreMes(periodo: string): string {
  const [, mes] = partesPeriodo(periodo);
  return MESES[mes - 1] ?? '';
}

/** 'YYYY-MM-DD' → '26 de julio' */
export function fechaLarga(fecha: string): string {
  const dia = Number(fecha.slice(8, 10));
  return `${dia} de ${nombreMes(periodoDe(fecha))}`;
}

/** 'YYYY-MM-DD' → '26 de julio de 2026' */
export function fechaCompleta(fecha: string): string {
  return `${fechaLarga(fecha)} de ${fecha.slice(0, 4)}`;
}

/** Cuántos días tiene el mes de un periodo. */
export function diasDelPeriodo(periodo: string): number {
  const [anio, mes] = partesPeriodo(periodo);
  // El día 0 del mes siguiente es el último del mes pedido.
  return new Date(anio, mes, 0).getDate();
}

/** Etiqueta amable para una fecha reciente: 'Hoy', 'Ayer' o '26 de julio'. */
export function fechaRelativa(fecha: string, referencia = hoy()): string {
  if (fecha === referencia) return 'Hoy';
  if (fecha === sumarDias(referencia, -1)) return 'Ayer';
  return fechaLarga(fecha);
}

/** Suma (o resta) días a una fecha 'YYYY-MM-DD' sin salirse del calendario. */
export function sumarDias(fecha: string, dias: number): string {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  const dia = Number(fecha.slice(8, 10));
  // Se construye en hora local a propósito, para que no intervenga UTC.
  const d = new Date(anio, mes - 1, dia + dias);
  return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
}

/** Primer y último día del periodo, en formato 'YYYY-MM-DD'. */
export function rangoPeriodo(periodo: string): { desde: string; hasta: string } {
  return {
    desde: `${periodo}-01`,
    hasta: `${periodo}-${dosDigitos(diasDelPeriodo(periodo))}`,
  };
}

function partesPeriodo(periodo: string): [number, number] {
  return [Number(periodo.slice(0, 4)), Number(periodo.slice(5, 7))];
}

function dosDigitos(n: number): string {
  return String(n).padStart(2, '0');
}
