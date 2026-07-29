import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { Categoria, Cuenta, Movimiento, Presupuesto } from '../datos/tipos';
import { construirLibro, nombreArchivo } from './exportar';

const sello = {
  creado_en: '2026-07-01T00:00:00.000Z',
  actualizado_en: '2026-07-01T00:00:00.000Z',
  borrado_en: null,
  pendiente: 0 as const,
  user_id: 'u1',
};

const CATEGORIAS: Categoria[] = [
  {
    ...sello,
    id: 'c-comida',
    nombre: 'Comida',
    tipo: 'gasto',
    color: 'x',
    tinte: 'y',
    tinta_icono: 'z',
    orden: 1,
    archivada: false,
  },
  {
    ...sello,
    id: 'c-salario',
    nombre: 'Salario',
    tipo: 'ingreso',
    color: 'x',
    tinte: 'y',
    tinta_icono: 'z',
    orden: 2,
    archivada: false,
  },
];

const CUENTAS: Cuenta[] = [
  {
    ...sello,
    id: 'cu-bac',
    nombre: 'Tarjeta BAC',
    tipo: 'credito',
    saldo_inicial: 0,
    tinte: 't',
    corte_dia: 5,
    orden: 1,
  },
];

const MOVIMIENTOS: Movimiento[] = [
  {
    ...sello,
    id: 'm2',
    fecha: '2026-07-26',
    titulo: 'Súper La Torre',
    nota: 'despensa',
    tipo: 'gasto',
    categoria_id: 'c-comida',
    cuenta_id: 'cu-bac',
    monto: 412.5,
  },
  {
    ...sello,
    id: 'm1',
    fecha: '2026-07-25',
    titulo: 'Sueldo julio',
    nota: null,
    tipo: 'ingreso',
    categoria_id: 'c-salario',
    cuenta_id: null,
    monto: 8500,
  },
];

const PRESUPUESTOS: Presupuesto[] = [
  { ...sello, id: 'p1', categoria_id: 'c-comida', periodo: '2026-07', monto: 1800 },
];

const base = {
  periodo: '2026-07',
  centavos: true,
  movimientos: MOVIMIENTOS,
  categorias: CATEGORIAS,
  cuentas: CUENTAS,
  presupuestos: PRESUPUESTOS,
};

function filasDe(libro: XLSX.WorkBook, hoja: string): Record<string, unknown>[] {
  const ws = libro.Sheets[hoja];
  if (!ws) throw new Error(`No existe la hoja ${hoja}`);
  return XLSX.utils.sheet_to_json(ws);
}

describe('nombreArchivo', () => {
  it('usa el mes en español y la extensión del formato', () => {
    expect(nombreArchivo('2026-07', 'xlsx')).toBe('Finanzas-julio-2026.xlsx');
    expect(nombreArchivo('2026-12', 'csv')).toBe('Finanzas-diciembre-2026.csv');
  });
});

describe('construirLibro en xlsx', () => {
  const libro = construirLibro({ ...base, formato: 'xlsx' });

  it('trae las tres hojas del diseño', () => {
    expect(libro.SheetNames).toEqual(['Movimientos', 'Resumen', 'Presupuestos']);
  });

  it('ordena los movimientos de más antiguo a más reciente', () => {
    const filas = filasDe(libro, 'Movimientos');
    expect(filas.map((f) => f['Fecha'])).toEqual(['2026-07-25', '2026-07-26']);
  });

  it('aplica el signo según el tipo: en la base el monto es siempre positivo', () => {
    const filas = filasDe(libro, 'Movimientos');
    const gasto = filas.find((f) => f['Descripción'] === 'Súper La Torre');
    const ingreso = filas.find((f) => f['Descripción'] === 'Sueldo julio');
    expect(gasto?.['Monto (Q)']).toBe(-412.5);
    expect(ingreso?.['Monto (Q)']).toBe(8500);
  });

  it('resuelve los nombres de categoría y cuenta, y deja vacío lo que falta', () => {
    const filas = filasDe(libro, 'Movimientos');
    const gasto = filas.find((f) => f['Descripción'] === 'Súper La Torre');
    expect(gasto?.['Categoría']).toBe('Comida');
    expect(gasto?.['Cuenta / método']).toBe('Tarjeta BAC');
    expect(gasto?.['Nota']).toBe('despensa');
    // El sueldo no tiene cuenta: la celda queda vacía, no ausente.
    const ingreso = filas.find((f) => f['Descripción'] === 'Sueldo julio');
    expect(ingreso?.['Cuenta / método']).toBe('');
    expect(ingreso?.['Nota']).toBe('');
  });

  it('el resumen cuadra con los movimientos', () => {
    const ws = libro.Sheets['Resumen'];
    const celdas = XLSX.utils.sheet_to_json(ws as XLSX.WorkSheet, { header: 1 }) as unknown[][];
    const porEtiqueta = new Map(
      celdas.filter((f) => f.length >= 2).map((f) => [String(f[0]), f[1]]),
    );
    expect(porEtiqueta.get('Ingresos (Q)')).toBe(8500);
    expect(porEtiqueta.get('Gastos (Q)')).toBe(412.5);
    expect(porEtiqueta.get('Saldo (Q)')).toBe(8087.5);
    expect(porEtiqueta.get('Movimientos')).toBe(2);
  });

  it('la hoja de presupuestos lleva el porcentaje usado', () => {
    const filas = filasDe(libro, 'Presupuestos');
    expect(filas[0]?.['Categoría']).toBe('Comida');
    expect(filas[0]?.['Presupuesto (Q)']).toBe(1800);
    expect(filas[0]?.['Gastado (Q)']).toBe(412.5);
    expect(filas[0]?.['% usado']).toBe('23%');
  });

  it('fija los anchos de columna que traía el diseño', () => {
    expect(libro.Sheets['Movimientos']?.['!cols']?.[0]).toEqual({ wch: 12 });
    expect(libro.Sheets['Movimientos']?.['!cols']).toHaveLength(7);
  });
});

describe('construirLibro en csv', () => {
  it('deja solo la hoja de movimientos, porque el CSV no admite más', () => {
    const libro = construirLibro({ ...base, formato: 'csv' });
    expect(libro.SheetNames).toEqual(['Movimientos']);
  });
});

describe('opción de centavos', () => {
  it('redondea los montos cuando se desactivan', () => {
    const libro = construirLibro({ ...base, formato: 'xlsx', centavos: false });
    const filas = filasDe(libro, 'Movimientos');
    const gasto = filas.find((f) => f['Descripción'] === 'Súper La Torre');
    expect(gasto?.['Monto (Q)']).toBe(-413);
  });
});
