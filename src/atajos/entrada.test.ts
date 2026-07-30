import { describe, expect, it } from 'vitest';
import { buscarPorNombre, enGuatemala, fechaDe, montoDe, normalizar, tipoDe } from './entrada';

describe('tipoDe', () => {
  it('acepta los dos valores canónicos', () => {
    expect(tipoDe('gasto')).toBe('gasto');
    expect(tipoDe('ingreso')).toBe('ingreso');
  });

  it('acepta sinónimos y variaciones de dictado', () => {
    expect(tipoDe('Compra')).toBe('gasto');
    expect(tipoDe('  PAGO  ')).toBe('gasto');
    expect(tipoDe('Depósito')).toBe('ingreso');
    expect(tipoDe('sueldo')).toBe('ingreso');
  });

  it('rechaza lo que no reconoce en vez de adivinar', () => {
    expect(tipoDe('transferencia')).toBeNull();
    expect(tipoDe('')).toBeNull();
    expect(tipoDe(undefined)).toBeNull();
    expect(tipoDe(42)).toBeNull();
  });
});

describe('montoDe', () => {
  it('lee números tal cual', () => {
    expect(montoDe(45)).toBe(45);
    expect(montoDe(45.5)).toBe(45.5);
    expect(montoDe('45')).toBe(45);
  });

  it('quita el símbolo de quetzal y los espacios', () => {
    expect(montoDe('Q45.50')).toBe(45.5);
    expect(montoDe(' Q 1200 ')).toBe(1200);
  });

  it('trata la coma como decimal cuando le siguen una o dos cifras', () => {
    expect(montoDe('45,50')).toBe(45.5);
    expect(montoDe('45,5')).toBe(45.5);
  });

  it('trata la coma como millares cuando le siguen tres cifras', () => {
    expect(montoDe('1,234')).toBe(1234);
    expect(montoDe('12,345')).toBe(12345);
  });

  it('resuelve el caso mixto quedándose con el último separador', () => {
    expect(montoDe('1,234.56')).toBe(1234.56);
    expect(montoDe('1.234,56')).toBe(1234.56);
  });

  it('redondea a dos decimales, que es lo que admite la columna', () => {
    expect(montoDe(10.999)).toBe(11);
    expect(montoDe(45.567)).toBe(45.57);
  });

  it('con tres cifras detrás del separador lo lee como millares', () => {
    // El dinero no tiene tres decimales, así que «45.567» solo puede ser
    // cuarenta y cinco mil. Leerlo como Q45.57 sería equivocarse por mil.
    expect(montoDe('45.567')).toBe(45567);
    expect(montoDe('1.234')).toBe(1234);
  });

  it('devuelve siempre positivo: el signo lo pone el tipo', () => {
    expect(montoDe('-45')).toBe(45);
    expect(montoDe(-45.5)).toBe(45.5);
  });

  it('rechaza lo que no contiene ningún dígito', () => {
    expect(montoDe('')).toBeNull();
    expect(montoDe('abc')).toBeNull();
    expect(montoDe('Q')).toBeNull();
    expect(montoDe(null)).toBeNull();
    expect(montoDe(Number.NaN)).toBeNull();
  });
});

describe('fechaDe', () => {
  it('acepta AAAA-MM-DD tal cual', () => {
    expect(fechaDe('2026-07-29')).toBe('2026-07-29');
  });

  it('sin fecha usa hoy en Guatemala', () => {
    // 03:00 UTC del día 30 son todavía las 21:00 del 29 en Guatemala.
    const instante = new Date('2026-07-30T03:00:00.000Z');
    expect(fechaDe(undefined, instante)).toBe('2026-07-29');
    expect(fechaDe('', instante)).toBe('2026-07-29');
    expect(fechaDe('hoy', instante)).toBe('2026-07-29');
  });

  it('el último día del mes no se escapa al mes siguiente', () => {
    // Este es el error caro: en UTC ya es agosto, pero el gasto es de julio.
    const instante = new Date('2026-08-01T02:30:00.000Z');
    expect(fechaDe(undefined, instante)).toBe('2026-07-31');
  });

  it('convierte a la zona de Guatemala un instante completo', () => {
    expect(fechaDe('2026-07-30T03:00:00.000Z')).toBe('2026-07-29');
  });

  it('rechaza lo que no es una fecha', () => {
    expect(fechaDe('el martes')).toBeNull();
  });
});

describe('enGuatemala', () => {
  it('resta las seis horas todo el año, porque no hay horario de verano', () => {
    expect(enGuatemala(new Date('2026-01-15T05:00:00.000Z'))).toBe('2026-01-14');
    expect(enGuatemala(new Date('2026-07-15T05:00:00.000Z'))).toBe('2026-07-14');
  });
});

describe('normalizar', () => {
  it('quita acentos y mayúsculas', () => {
    expect(normalizar('Comída')).toBe('comida');
    expect(normalizar('  TRANSPORTE  ')).toBe('transporte');
  });
});

describe('buscarPorNombre', () => {
  const categorias = [
    { id: 'a', nombre: 'Ahorro' },
    { id: 'b', nombre: 'Ahorro largo plazo' },
    { id: 'c', nombre: 'Comida' },
    { id: 'd', nombre: 'Transporte' },
  ];

  it('prefiere la coincidencia exacta sobre la de prefijo', () => {
    expect(buscarPorNombre(categorias, 'Ahorro')?.id).toBe('a');
  });

  it('ignora acentos y mayúsculas', () => {
    expect(buscarPorNombre(categorias, 'comída')?.id).toBe('c');
  });

  it('cae al prefijo cuando no hay exacta', () => {
    expect(buscarPorNombre(categorias, 'transp')?.id).toBe('d');
  });

  it('cae al contenido como último recurso', () => {
    expect(buscarPorNombre(categorias, 'plazo')?.id).toBe('b');
  });

  it('sin nombre no adivina', () => {
    expect(buscarPorNombre(categorias, '')).toBeUndefined();
    expect(buscarPorNombre(categorias, undefined)).toBeUndefined();
  });

  it('devuelve undefined cuando de verdad no hay nada parecido', () => {
    expect(buscarPorNombre(categorias, 'gasolina')).toBeUndefined();
  });
});
