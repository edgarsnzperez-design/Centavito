/**
 * El corazón de la app: funciones puras que convierten movimientos en los
 * números que pinta cada pantalla. Sin React, sin base de datos, sin fechas
 * del sistema — todo entra por parámetro, así que todo es comprobable.
 */

import type { Categoria, Cuenta, Movimiento, Presupuesto } from '../datos/tipos';
import { diasDelPeriodo, periodoDe } from './fechas';

/** Color de la porción «Otros» de la dona, tal como en el diseño. */
const COLOR_OTROS = 'var(--color-accent-200)';

// ── Resumen del mes ──────────────────────────────────────────────────────

export interface ResumenMes {
  ingresos: number;
  gastos: number;
  /** Ingresos − gastos. Es el «Te queda este mes» del encabezado. */
  saldo: number;
}

export function resumenMes(movimientos: Movimiento[]): ResumenMes {
  let ingresos = 0;
  let gastos = 0;
  for (const m of movimientos) {
    if (m.tipo === 'ingreso') ingresos += m.monto;
    else gastos += m.monto;
  }
  return { ingresos, gastos, saldo: ingresos - gastos };
}

/** Filtra los movimientos vivos de un periodo 'YYYY-MM'. */
export function delPeriodo(movimientos: Movimiento[], periodo: string): Movimiento[] {
  return movimientos.filter((m) => m.borrado_en === null && periodoDe(m.fecha) === periodo);
}

// ── Reparto por categoría y dona ─────────────────────────────────────────

export interface Porcion {
  id: string;
  nombre: string;
  color: string;
  monto: number;
  /** Entero. El conjunto siempre suma exactamente 100. */
  pct: number;
}

/**
 * Gasto agrupado por categoría, de mayor a menor.
 *
 * `limite` recorta la lista y acumula el resto en una porción «Otros», que es
 * como lo muestran tanto Inicio (4 + Otros) como Reportes (5 + Otros).
 */
export function gastoPorCategoria(
  movimientos: Movimiento[],
  categorias: Categoria[],
  limite?: number,
): Porcion[] {
  const porId = new Map(categorias.map((c) => [c.id, c]));
  const acumulado = new Map<string, number>();

  for (const m of movimientos) {
    if (m.tipo !== 'gasto') continue;
    const clave = m.categoria_id ?? '__sin__';
    acumulado.set(clave, (acumulado.get(clave) ?? 0) + m.monto);
  }

  let porciones = [...acumulado.entries()]
    .map(([id, monto]) => {
      const categoria = porId.get(id);
      return {
        id,
        nombre: categoria?.nombre ?? 'Sin categoría',
        color: categoria?.color ?? 'var(--color-neutral-400)',
        monto,
        pct: 0,
      };
    })
    .sort((a, b) => b.monto - a.monto);

  if (limite !== undefined && porciones.length > limite) {
    const visibles = porciones.slice(0, limite);
    const resto = porciones.slice(limite).reduce((suma, p) => suma + p.monto, 0);
    porciones = [...visibles, { id: '__otros__', nombre: 'Otros', color: COLOR_OTROS, monto: resto, pct: 0 }];
  }

  return repartirPorcentajes(porciones);
}

/**
 * Asigna porcentajes enteros que suman exactamente 100 (método del resto
 * mayor). Sin esto la leyenda muestra 33+19+10+8+29=99 y se nota.
 */
function repartirPorcentajes(porciones: Porcion[]): Porcion[] {
  const total = porciones.reduce((suma, p) => suma + p.monto, 0);
  if (total <= 0) return porciones.map((p) => ({ ...p, pct: 0 }));

  const exactos = porciones.map((p) => (p.monto / total) * 100);
  const bajos = exactos.map((v) => Math.floor(v));
  let faltante = 100 - bajos.reduce((suma, v) => suma + v, 0);

  const orden = exactos
    .map((v, i) => ({ i, resto: v - Math.floor(v) }))
    .sort((a, b) => b.resto - a.resto);

  const extra = new Array<number>(porciones.length).fill(0);
  for (const { i } of orden) {
    if (faltante <= 0) break;
    extra[i] = 1;
    faltante -= 1;
  }

  return porciones.map((p, i) => ({ ...p, pct: (bajos[i] ?? 0) + (extra[i] ?? 0) }));
}

/**
 * Construye el `conic-gradient` de la dona a partir de las porciones.
 *
 * Se usan los montos reales (no los porcentajes redondeados) para que los
 * cortes queden exactos y el último cierre siempre en 100%.
 */
export function gradienteDona(porciones: Porcion[]): string {
  const vivas = porciones.filter((p) => p.monto > 0);
  if (vivas.length === 0) return 'var(--color-neutral-200)';

  const total = vivas.reduce((suma, p) => suma + p.monto, 0);
  const tramos: string[] = [];
  let acumulado = 0;

  vivas.forEach((p, i) => {
    const desde = (acumulado / total) * 100;
    acumulado += p.monto;
    // El último tramo se fuerza a 100% para que no quede una rendija por redondeo.
    const hasta = i === vivas.length - 1 ? 100 : (acumulado / total) * 100;
    tramos.push(`${p.color} ${redondear(desde)}% ${redondear(hasta)}%`);
  });

  return `conic-gradient(${tramos.join(',')})`;
}

function redondear(n: number): number {
  return Math.round(n * 100) / 100;
}

// ── Presupuestos ─────────────────────────────────────────────────────────

export type EstadoBadge = 'Holgado' | 'Al día' | 'Ojo' | 'Casi' | 'Pasado';

export interface FilaPresupuesto {
  categoria: Categoria;
  presupuestado: number;
  gastado: number;
  /** Puede pasar de 100 si se excedió. */
  pct: number;
  /** Recortado a 100 para pintar la barra. */
  pctBarra: number;
  badge: EstadoBadge;
}

/**
 * Umbrales tomados del propio diseño: allí 69% aparece como «Al día», 78% y
 * 74% como «Ojo», 24% como «Holgado» y 90% como «Casi».
 */
export function badgeDe(pct: number): EstadoBadge {
  if (pct >= 100) return 'Pasado';
  if (pct >= 90) return 'Casi';
  if (pct >= 70) return 'Ojo';
  if (pct >= 50) return 'Al día';
  return 'Holgado';
}

export function estadoPresupuestos(
  movimientos: Movimiento[],
  presupuestos: Presupuesto[],
  categorias: Categoria[],
): FilaPresupuesto[] {
  const gastadoPorCategoria = new Map<string, number>();
  for (const m of movimientos) {
    if (m.tipo !== 'gasto' || m.categoria_id === null) continue;
    gastadoPorCategoria.set(m.categoria_id, (gastadoPorCategoria.get(m.categoria_id) ?? 0) + m.monto);
  }

  const porId = new Map(categorias.map((c) => [c.id, c]));

  return presupuestos
    .filter((p) => p.borrado_en === null && porId.has(p.categoria_id))
    .map((p) => {
      const categoria = porId.get(p.categoria_id) as Categoria;
      const gastado = gastadoPorCategoria.get(p.categoria_id) ?? 0;
      const pct = p.monto > 0 ? Math.round((gastado / p.monto) * 100) : 0;
      return {
        categoria,
        presupuestado: p.monto,
        gastado,
        pct,
        pctBarra: Math.min(100, pct),
        badge: badgeDe(pct),
      };
    })
    .sort((a, b) => a.categoria.orden - b.categoria.orden);
}

/** Totales de la tarjeta superior de la pantalla de Presupuestos. */
export function totalPresupuestos(filas: FilaPresupuesto[]): {
  presupuestado: number;
  gastado: number;
  pct: number;
  pctBarra: number;
} {
  const presupuestado = filas.reduce((s, f) => s + f.presupuestado, 0);
  const gastado = filas.reduce((s, f) => s + f.gastado, 0);
  const pct = presupuestado > 0 ? Math.round((gastado / presupuestado) * 100) : 0;
  return { presupuestado, gastado, pct, pctBarra: Math.min(100, pct) };
}

// ── Gasto por semana ─────────────────────────────────────────────────────

export interface BarraSemana {
  nombre: string;
  monto: number;
  /** Porcentaje de alto dentro del contenedor de 132px. */
  altura: number;
  color: string;
}

const COLORES_SEMANA = [
  'var(--color-accent-300)',
  'var(--color-accent-400)',
  'var(--color-accent-500)',
  'var(--color-accent-600)',
];

/**
 * Cuatro barras S1–S4. La cuarta absorbe los días 22 al final del mes, así que
 * en meses de 31 días es de 10 días — igual que en el diseño.
 *
 * La barra más alta ocupa el 66% del contenedor, que es la proporción que usa
 * el mockup para dejar sitio a la etiqueta del monto encima.
 */
export function gastoPorSemana(movimientos: Movimiento[], periodo: string): BarraSemana[] {
  const dias = diasDelPeriodo(periodo);
  const cortes = [7, 14, 21, dias];
  const montos = [0, 0, 0, 0];

  for (const m of movimientos) {
    if (m.tipo !== 'gasto') continue;
    const dia = Number(m.fecha.slice(8, 10));
    const indice = cortes.findIndex((corte) => dia <= corte);
    const i = indice === -1 ? 3 : indice;
    montos[i] = (montos[i] ?? 0) + m.monto;
  }

  const maximo = Math.max(...montos);

  return montos.map((monto, i) => ({
    nombre: `S${i + 1}`,
    monto,
    altura: maximo > 0 ? Math.round((monto / maximo) * 66) : 0,
    color: COLORES_SEMANA[i] as string,
  }));
}

// ── Comparación con el mes anterior ──────────────────────────────────────

export interface Comparativa {
  /** Entero con signo: −8 significa que se gastó un 8% menos. */
  porcentaje: number;
  /** true cuando no hay mes anterior con el que comparar. */
  sinReferencia: boolean;
}

export function comparativaGasto(
  movimientosActual: Movimiento[],
  movimientosAnterior: Movimiento[],
): Comparativa {
  const actual = resumenMes(movimientosActual).gastos;
  const anterior = resumenMes(movimientosAnterior).gastos;
  if (anterior <= 0) return { porcentaje: 0, sinReferencia: true };
  return { porcentaje: Math.round(((actual - anterior) / anterior) * 100), sinReferencia: false };
}

// ── Agrupación por día ───────────────────────────────────────────────────

export interface GrupoDia {
  fecha: string;
  /** Suma con signo del día: negativa si se gastó más de lo que entró. */
  subtotal: number;
  movimientos: Movimiento[];
}

/** Agrupa por fecha, de la más reciente a la más antigua. */
export function agruparPorDia(movimientos: Movimiento[]): GrupoDia[] {
  const grupos = new Map<string, Movimiento[]>();

  for (const m of movimientos) {
    const lista = grupos.get(m.fecha);
    if (lista) lista.push(m);
    else grupos.set(m.fecha, [m]);
  }

  return [...grupos.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([fecha, lista]) => ({
      fecha,
      subtotal: lista.reduce((s, m) => s + (m.tipo === 'gasto' ? -m.monto : m.monto), 0),
      movimientos: [...lista].sort((a, b) => b.creado_en.localeCompare(a.creado_en)),
    }));
}

// ── Saldos de cuenta ─────────────────────────────────────────────────────

/** Saldo inicial más todos los movimientos vivos de esa cuenta. */
export function saldoCuenta(cuenta: Cuenta, movimientos: Movimiento[]): number {
  return movimientos.reduce((saldo, m) => {
    if (m.borrado_en !== null || m.cuenta_id !== cuenta.id) return saldo;
    return saldo + (m.tipo === 'gasto' ? -m.monto : m.monto);
  }, cuenta.saldo_inicial);
}

// ── Búsqueda y filtros de la pantalla de Movimientos ─────────────────────

export interface Filtros {
  texto: string;
  tipo: 'todo' | 'gasto' | 'ingreso';
  categoriaId: string | null;
  cuentaId: string | null;
  periodo: string | null;
}

export const FILTROS_VACIOS: Filtros = {
  texto: '',
  tipo: 'todo',
  categoriaId: null,
  cuentaId: null,
  periodo: null,
};

export function filtrar(movimientos: Movimiento[], filtros: Filtros): Movimiento[] {
  const texto = filtros.texto.trim().toLowerCase();

  return movimientos.filter((m) => {
    if (m.borrado_en !== null) return false;
    if (filtros.tipo !== 'todo' && m.tipo !== filtros.tipo) return false;
    if (filtros.categoriaId !== null && m.categoria_id !== filtros.categoriaId) return false;
    if (filtros.cuentaId !== null && m.cuenta_id !== filtros.cuentaId) return false;
    if (filtros.periodo !== null && periodoDe(m.fecha) !== filtros.periodo) return false;
    if (texto !== '') {
      const heno = `${m.titulo} ${m.nota ?? ''}`.toLowerCase();
      if (!heno.includes(texto)) return false;
    }
    return true;
  });
}

// ── Frase de cierre de Reportes ──────────────────────────────────────────

/**
 * El mockup remata Reportes con una observación en lenguaje natural. Se genera
 * a partir de la categoría dominante y de lo que quedaría si se recortara.
 */
export function observacionDelMes(
  porciones: Porcion[],
  resumen: ResumenMes,
): { texto: string } | null {
  const mayor = porciones.find((p) => p.id !== '__otros__' && p.monto > 0);
  if (!mayor || resumen.gastos <= 0) return null;

  if (mayor.pct >= 30) {
    const recorte = Math.round(mayor.monto * 0.15);
    if (recorte < 1) return null;
    const proyectado = resumen.saldo + recorte;
    return {
      texto:
        `${mayor.nombre} se llevó ${mayor.pct}% del mes. ` +
        `Si bajas Q${recorte.toLocaleString('es-GT')}, cierras con Q${Math.round(proyectado).toLocaleString('es-GT')}.`,
    };
  }

  return {
    texto: `Tu mayor gasto fue ${mayor.nombre.toLowerCase()}, con ${mayor.pct}% del total. Vas repartido.`,
  };
}
