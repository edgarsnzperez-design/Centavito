import { describe, expect, it } from 'vitest';
import type { Categoria, Movimiento, Presupuesto } from '../datos/tipos';
import {
  agruparPorDia,
  badgeDe,
  comparativaGasto,
  delPeriodo,
  estadoPresupuestos,
  filtrar,
  FILTROS_VACIOS,
  gastoPorCategoria,
  gastoPorSemana,
  gradienteDona,
  resumenMes,
  saldoCuenta,
  totalPresupuestos,
} from './calculos';

// ── Andamiaje ────────────────────────────────────────────────────────────

let secuencia = 0;

function cat(nombre: string, color: string, orden: number): Categoria {
  return {
    id: `cat-${nombre}`,
    user_id: 'u1',
    nombre,
    tipo: nombre === 'Salario' || nombre === 'Extras' ? 'ingreso' : 'gasto',
    color,
    tinte: 'var(--color-accent-200)',
    tinta_icono: 'var(--color-accent-800)',
    orden,
    archivada: false,
    creado_en: '2026-07-01T00:00:00.000Z',
    actualizado_en: '2026-07-01T00:00:00.000Z',
    borrado_en: null,
    pendiente: 0,
  };
}

const CATEGORIAS = [
  cat('Comida', 'var(--color-accent-500)', 1),
  cat('Servicios', 'var(--color-accent-700)', 2),
  cat('Transporte', 'var(--color-accent-2-500)', 3),
  cat('Ocio', 'var(--color-accent-2-300)', 4),
  cat('Salud', 'var(--color-neutral-400)', 5),
  cat('Salario', 'var(--color-accent-2-600)', 6),
  cat('Extras', 'var(--color-accent-2-400)', 7),
];

function mov(
  fecha: string,
  titulo: string,
  tipo: 'gasto' | 'ingreso',
  categoria: string,
  monto: number,
  cuenta = 'cta-banrural',
): Movimiento {
  secuencia += 1;
  return {
    id: `mov-${secuencia}`,
    user_id: 'u1',
    fecha,
    titulo,
    nota: null,
    tipo,
    categoria_id: `cat-${categoria}`,
    cuenta_id: cuenta,
    monto,
    creado_en: `2026-07-01T00:00:${String(secuencia).padStart(2, '0')}.000Z`,
    actualizado_en: '2026-07-01T00:00:00.000Z',
    borrado_en: null,
    pendiente: 0,
  };
}

/**
 * Los ocho movimientos del documento de diseño. Son el caso de referencia:
 * si la app calcula bien, reproduce exactamente los números del video.
 */
const MOVIMIENTOS_DEL_DISENO: Movimiento[] = [
  mov('2026-07-26', 'Súper La Torre', 'gasto', 'Comida', 412.5, 'cta-bac'),
  mov('2026-07-26', 'Panadería San Martín', 'gasto', 'Comida', 38.0, 'cta-efectivo'),
  mov('2026-07-25', 'Sueldo julio', 'ingreso', 'Salario', 8500.0),
  mov('2026-07-25', 'Uber al trabajo', 'gasto', 'Transporte', 38.0, 'cta-efectivo'),
  mov('2026-07-24', 'Café El Injerto', 'gasto', 'Comida', 65.0, 'cta-bac'),
  mov('2026-07-23', 'Luz — EEGSA', 'gasto', 'Servicios', 285.4),
  mov('2026-07-22', 'Farmacia Galeno', 'gasto', 'Salud', 120.0, 'cta-efectivo'),
  mov('2026-07-18', 'Freelance diseño', 'ingreso', 'Extras', 1200.0),
];

// ── Resumen ──────────────────────────────────────────────────────────────

describe('resumenMes', () => {
  it('reproduce los totales del diseño', () => {
    const { ingresos, gastos, saldo } = resumenMes(MOVIMIENTOS_DEL_DISENO);
    expect(ingresos).toBe(9700);
    expect(gastos).toBeCloseTo(958.9, 2);
    expect(saldo).toBeCloseTo(8741.1, 2);
  });

  it('devuelve ceros sin movimientos', () => {
    expect(resumenMes([])).toEqual({ ingresos: 0, gastos: 0, saldo: 0 });
  });
});

describe('delPeriodo', () => {
  it('se queda solo con el mes pedido y descarta los borrados', () => {
    const otroMes = mov('2026-06-30', 'Junio', 'gasto', 'Comida', 10);
    const borrado = { ...mov('2026-07-05', 'Borrado', 'gasto', 'Comida', 99), borrado_en: 'x' };
    const lista = [...MOVIMIENTOS_DEL_DISENO, otroMes, borrado];
    expect(delPeriodo(lista, '2026-07')).toHaveLength(8);
  });
});

// ── Reparto por categoría ────────────────────────────────────────────────

describe('gastoPorCategoria', () => {
  it('ordena de mayor a menor y reparte porcentajes que suman 100', () => {
    const porciones = gastoPorCategoria(MOVIMIENTOS_DEL_DISENO, CATEGORIAS);
    expect(porciones.map((p) => p.nombre)).toEqual(['Comida', 'Servicios', 'Salud', 'Transporte']);
    expect(porciones.reduce((s, p) => s + p.pct, 0)).toBe(100);
    // Comida = 412.50 + 38 + 65 = 515.50 de 958.90 → 54%
    expect(porciones[0]?.monto).toBeCloseTo(515.5, 2);
    expect(porciones[0]?.pct).toBe(54);
  });

  it('acumula el sobrante en «Otros» cuando se pide un límite', () => {
    const porciones = gastoPorCategoria(MOVIMIENTOS_DEL_DISENO, CATEGORIAS, 2);
    expect(porciones).toHaveLength(3);
    expect(porciones[2]?.nombre).toBe('Otros');
    expect(porciones[2]?.monto).toBeCloseTo(120 + 38, 2);
    expect(porciones.reduce((s, p) => s + p.pct, 0)).toBe(100);
  });

  it('reparte 100 aunque los porcentajes exactos sean periódicos', () => {
    const tres = [
      mov('2026-07-01', 'A', 'gasto', 'Comida', 10),
      mov('2026-07-01', 'B', 'gasto', 'Servicios', 10),
      mov('2026-07-01', 'C', 'gasto', 'Salud', 10),
    ];
    const porciones = gastoPorCategoria(tres, CATEGORIAS);
    expect(porciones.reduce((s, p) => s + p.pct, 0)).toBe(100);
  });

  it('agrupa lo que no tiene categoría', () => {
    const huerfano = { ...mov('2026-07-01', 'Suelto', 'gasto', 'Comida', 50), categoria_id: null };
    const porciones = gastoPorCategoria([huerfano], CATEGORIAS);
    expect(porciones[0]?.nombre).toBe('Sin categoría');
  });

  it('no cuenta los ingresos', () => {
    const porciones = gastoPorCategoria(MOVIMIENTOS_DEL_DISENO, CATEGORIAS);
    expect(porciones.some((p) => p.nombre === 'Salario')).toBe(false);
  });
});

describe('gradienteDona', () => {
  it('encadena los tramos y cierra exactamente en 100%', () => {
    const porciones = gastoPorCategoria(MOVIMIENTOS_DEL_DISENO, CATEGORIAS);
    const css = gradienteDona(porciones);
    expect(css.startsWith('conic-gradient(')).toBe(true);
    expect(css).toContain('0% ');
    expect(css.endsWith('100%)')).toBe(true);
  });

  it('devuelve un gris liso cuando no hay gasto', () => {
    expect(gradienteDona([])).toBe('var(--color-neutral-200)');
  });

  it('el final de un tramo es el principio del siguiente', () => {
    const porciones = gastoPorCategoria(MOVIMIENTOS_DEL_DISENO, CATEGORIAS);
    const tramos = gradienteDona(porciones)
      .replace('conic-gradient(', '')
      .replace(/\)$/, '')
      .split(',');
    for (let i = 1; i < tramos.length; i += 1) {
      const anterior = (tramos[i - 1] as string).trim().split(' ');
      const actual = (tramos[i] as string).trim().split(' ');
      expect(actual[1]).toBe(anterior[2]);
    }
  });
});

// ── Presupuestos ─────────────────────────────────────────────────────────

describe('badgeDe', () => {
  it('usa los mismos umbrales que el diseño', () => {
    expect(badgeDe(24)).toBe('Holgado');
    expect(badgeDe(64)).toBe('Al día');
    expect(badgeDe(69)).toBe('Al día');
    expect(badgeDe(74)).toBe('Ojo');
    expect(badgeDe(78)).toBe('Ojo');
    expect(badgeDe(90)).toBe('Casi');
    expect(badgeDe(100)).toBe('Pasado');
    expect(badgeDe(140)).toBe('Pasado');
  });
});

describe('estadoPresupuestos', () => {
  const presupuesto = (categoria: string, monto: number): Presupuesto => ({
    id: `pre-${categoria}`,
    user_id: 'u1',
    categoria_id: `cat-${categoria}`,
    periodo: '2026-07',
    monto,
    creado_en: '2026-07-01T00:00:00.000Z',
    actualizado_en: '2026-07-01T00:00:00.000Z',
    borrado_en: null,
    pendiente: 0,
  });

  it('calcula gastado, porcentaje y badge por categoría', () => {
    const filas = estadoPresupuestos(
      MOVIMIENTOS_DEL_DISENO,
      [presupuesto('Comida', 1000), presupuesto('Servicios', 900)],
      CATEGORIAS,
    );
    const comida = filas.find((f) => f.categoria.nombre === 'Comida');
    expect(comida?.gastado).toBeCloseTo(515.5, 2);
    expect(comida?.pct).toBe(52);
    expect(comida?.badge).toBe('Al día');

    const servicios = filas.find((f) => f.categoria.nombre === 'Servicios');
    expect(servicios?.pct).toBe(32);
    expect(servicios?.badge).toBe('Holgado');
  });

  it('recorta la barra al 100% aunque el gasto se pase', () => {
    const filas = estadoPresupuestos(MOVIMIENTOS_DEL_DISENO, [presupuesto('Comida', 100)], CATEGORIAS);
    expect(filas[0]?.pct).toBe(516);
    expect(filas[0]?.pctBarra).toBe(100);
    expect(filas[0]?.badge).toBe('Pasado');
  });

  it('ignora presupuestos de categorías que ya no existen', () => {
    const filas = estadoPresupuestos(MOVIMIENTOS_DEL_DISENO, [presupuesto('Fantasma', 500)], CATEGORIAS);
    expect(filas).toHaveLength(0);
  });

  it('suma los totales de la tarjeta superior', () => {
    const filas = estadoPresupuestos(
      MOVIMIENTOS_DEL_DISENO,
      [presupuesto('Comida', 1000), presupuesto('Servicios', 900)],
      CATEGORIAS,
    );
    const total = totalPresupuestos(filas);
    expect(total.presupuestado).toBe(1900);
    expect(total.gastado).toBeCloseTo(800.9, 2);
    expect(total.pct).toBe(42);
  });
});

// ── Semanas ──────────────────────────────────────────────────────────────

describe('gastoPorSemana', () => {
  it('reparte en cuatro cubos y normaliza la altura al 66%', () => {
    const barras = gastoPorSemana(MOVIMIENTOS_DEL_DISENO, '2026-07');
    expect(barras.map((b) => b.nombre)).toEqual(['S1', 'S2', 'S3', 'S4']);
    // Todos los gastos del diseño caen entre el 22 y el 26, o sea en S4.
    expect(barras.slice(0, 3).every((b) => b.monto === 0)).toBe(true);
    expect(barras[3]?.monto).toBeCloseTo(958.9, 2);
    expect(barras[3]?.altura).toBe(66);
  });

  it('mete el día 22 en la cuarta semana y el 21 en la tercera', () => {
    const barras = gastoPorSemana(
      [mov('2026-07-21', 'A', 'gasto', 'Comida', 100), mov('2026-07-22', 'B', 'gasto', 'Comida', 200)],
      '2026-07',
    );
    expect(barras[2]?.monto).toBe(100);
    expect(barras[3]?.monto).toBe(200);
  });

  it('mete el último día del mes en la cuarta semana', () => {
    const barras = gastoPorSemana([mov('2026-02-28', 'Feb', 'gasto', 'Comida', 50)], '2026-02');
    expect(barras[3]?.monto).toBe(50);
  });

  it('deja todas las alturas en cero si no hubo gasto', () => {
    expect(gastoPorSemana([], '2026-07').every((b) => b.altura === 0)).toBe(true);
  });
});

// ── Comparativa ──────────────────────────────────────────────────────────

describe('comparativaGasto', () => {
  it('calcula la variación porcentual contra el mes anterior', () => {
    const junio = [mov('2026-06-10', 'X', 'gasto', 'Comida', 1000)];
    const julio = [mov('2026-07-10', 'Y', 'gasto', 'Comida', 920)];
    expect(comparativaGasto(julio, junio).porcentaje).toBe(-8);
  });

  it('avisa cuando no hay mes anterior con el que comparar', () => {
    expect(comparativaGasto(MOVIMIENTOS_DEL_DISENO, []).sinReferencia).toBe(true);
  });
});

// ── Agrupación ───────────────────────────────────────────────────────────

describe('agruparPorDia', () => {
  it('agrupa por fecha descendente con su subtotal', () => {
    const grupos = agruparPorDia(MOVIMIENTOS_DEL_DISENO);
    expect(grupos.map((g) => g.fecha)).toEqual([
      '2026-07-26',
      '2026-07-25',
      '2026-07-24',
      '2026-07-23',
      '2026-07-22',
      '2026-07-18',
    ]);
    expect(grupos[0]?.subtotal).toBeCloseTo(-450.5, 2);
    expect(grupos[1]?.subtotal).toBeCloseTo(8462, 2);
  });
});

// ── Saldos ───────────────────────────────────────────────────────────────

describe('saldoCuenta', () => {
  const cuenta = {
    id: 'cta-efectivo',
    user_id: 'u1',
    nombre: 'Efectivo',
    tipo: 'efectivo' as const,
    saldo_inicial: 1000,
    tinte: 'var(--color-neutral-300)',
    corte_dia: null,
    orden: 1,
    creado_en: '2026-07-01T00:00:00.000Z',
    actualizado_en: '2026-07-01T00:00:00.000Z',
    borrado_en: null,
    pendiente: 0 as const,
  };

  it('resta gastos y suma ingresos solo de esa cuenta', () => {
    // En efectivo: 38 (panadería) + 38 (uber) + 120 (farmacia) = 196
    expect(saldoCuenta(cuenta, MOVIMIENTOS_DEL_DISENO)).toBeCloseTo(804, 2);
  });

  it('no cuenta los movimientos borrados', () => {
    const conBorrado = MOVIMIENTOS_DEL_DISENO.map((m) =>
      m.titulo === 'Farmacia Galeno' ? { ...m, borrado_en: '2026-07-27T00:00:00.000Z' } : m,
    );
    expect(saldoCuenta(cuenta, conBorrado)).toBeCloseTo(924, 2);
  });
});

// ── Filtros ──────────────────────────────────────────────────────────────

describe('filtrar', () => {
  it('busca en el título sin distinguir mayúsculas ni acentos del texto', () => {
    const r = filtrar(MOVIMIENTOS_DEL_DISENO, { ...FILTROS_VACIOS, texto: 'súper' });
    expect(r).toHaveLength(1);
    expect(r[0]?.titulo).toBe('Súper La Torre');
  });

  it('busca también en la nota', () => {
    const conNota = [{ ...(MOVIMIENTOS_DEL_DISENO[0] as Movimiento), nota: 'despensa del mes' }];
    expect(filtrar(conNota, { ...FILTROS_VACIOS, texto: 'despensa' })).toHaveLength(1);
  });

  it('combina tipo, categoría y cuenta', () => {
    const r = filtrar(MOVIMIENTOS_DEL_DISENO, {
      ...FILTROS_VACIOS,
      tipo: 'gasto',
      categoriaId: 'cat-Comida',
      cuentaId: 'cta-bac',
    });
    expect(r.map((m) => m.titulo)).toEqual(['Súper La Torre', 'Café El Injerto']);
  });

  it('descarta los borrados siempre', () => {
    const conBorrado = MOVIMIENTOS_DEL_DISENO.map((m) => ({ ...m, borrado_en: 'x' }));
    expect(filtrar(conBorrado, FILTROS_VACIOS)).toHaveLength(0);
  });
});
