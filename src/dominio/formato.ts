/**
 * Presentación de cantidades y textos.
 *
 * El diseño usa el signo menos tipográfico U+2212 («−»), no el guion del
 * teclado, y siempre antepone el signo a la Q: «−Q412.50», «+Q8,500.00».
 */

const MENOS = '−';

const CON_CENTAVOS = new Intl.NumberFormat('es-GT', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const SIN_CENTAVOS = new Intl.NumberFormat('es-GT', {
  maximumFractionDigits: 0,
});

interface OpcionesMonto {
  /** Añade «+» o «−» delante. Por defecto no. */
  signo?: boolean;
  /** Muestra los decimales. Por defecto sí. */
  centavos?: boolean;
}

/**
 * Formatea un monto en quetzales.
 *
 * @param monto Valor con signo: negativo para gastos.
 */
export function q(monto: number, opciones: OpcionesMonto = {}): string {
  const { signo = false, centavos = true } = opciones;
  const fmt = centavos ? CON_CENTAVOS : SIN_CENTAVOS;
  const absoluto = fmt.format(Math.abs(monto));

  if (!signo) return `Q${absoluto}`;
  // El cero no lleva signo: «Q0.00» se lee mejor que «+Q0.00».
  if (monto === 0) return `Q${absoluto}`;
  return `${monto < 0 ? MENOS : '+'}Q${absoluto}`;
}

/** Monto redondeado sin decimales, como en las barras de presupuesto. */
export function qRedondo(monto: number): string {
  return q(monto, { centavos: false });
}

/** Convierte el monto de un movimiento a su valor con signo. */
export function conSigno(monto: number, tipo: 'gasto' | 'ingreso'): number {
  return tipo === 'gasto' ? -Math.abs(monto) : Math.abs(monto);
}

/** '33%' — el porcentaje ya viene redondeado desde el dominio. */
export function pct(valor: number): string {
  return `${valor}%`;
}

/** Variación contra otro periodo: '−8%' / '+12%' / 'igual'. */
export function variacion(porcentaje: number): string {
  if (porcentaje === 0) return 'igual';
  return `${porcentaje < 0 ? MENOS : '+'}${Math.abs(porcentaje)}%`;
}

/**
 * Dos letras para el avatar circular de cada movimiento.
 *
 * Iniciales de las dos primeras palabras; si solo hay una, sus dos primeras
 * letras. Se probaron variantes que saltan artículos, pero el diseño conserva
 * «Súper La Torre» → SL y «Café El Injerto» → CE, así que la regla simple es
 * la que más se le parece.
 */
export function iniciales(titulo: string): string {
  const palabras = titulo
    .split(/[\s\-—–_/]+/)
    .map((p) => p.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((p) => p.length > 0);

  if (palabras.length === 0) return '··';
  if (palabras.length === 1) return (palabras[0] as string).slice(0, 2).toUpperCase();
  return `${(palabras[0] as string).charAt(0)}${(palabras[1] as string).charAt(0)}`.toUpperCase();
}

/** '24 KB', '1.2 MB' — para el historial de exportaciones. */
export function tamanioArchivo(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/** 'hace 2 min', 'hace 3 h', 'ahora' — para el estado de sincronía. */
export function haceCuanto(iso: string | null): string {
  if (!iso) return 'nunca';
  const segundos = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (segundos < 45) return 'ahora';
  const minutos = Math.round(segundos / 60);
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  return `hace ${dias} ${dias === 1 ? 'día' : 'días'}`;
}
