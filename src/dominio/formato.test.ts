import { describe, expect, it } from 'vitest';
import {
  diasDelPeriodo,
  fechaLarga,
  nombrePeriodo,
  periodoAnterior,
  periodoDe,
  periodoSiguiente,
  rangoPeriodo,
  sumarDias,
} from './fechas';
import { conSigno, iniciales, q, qRedondo, tamanioArchivo, variacion } from './formato';

describe('q', () => {
  it('formatea como el diseño, con separador de miles y dos decimales', () => {
    expect(q(5954.1)).toBe('Q5,954.10');
    expect(q(9700)).toBe('Q9,700.00');
    expect(q(3745.9)).toBe('Q3,745.90');
  });

  it('antepone el signo menos tipográfico U+2212, no el guion', () => {
    expect(q(-412.5, { signo: true })).toBe('−Q412.50');
    expect(q(-412.5, { signo: true })).not.toContain('-');
  });

  it('antepone «+» a los ingresos', () => {
    expect(q(8500, { signo: true })).toBe('+Q8,500.00');
  });

  it('deja el cero sin signo', () => {
    expect(q(0, { signo: true })).toBe('Q0.00');
  });

  it('puede omitir los centavos', () => {
    expect(qRedondo(1240)).toBe('Q1,240');
    expect(qRedondo(1240.7)).toBe('Q1,241');
  });
});

describe('conSigno', () => {
  it('deriva el signo del tipo, no del valor guardado', () => {
    expect(conSigno(412.5, 'gasto')).toBe(-412.5);
    expect(conSigno(412.5, 'ingreso')).toBe(412.5);
    // Aunque llegue un negativo por error, el tipo manda.
    expect(conSigno(-412.5, 'ingreso')).toBe(412.5);
  });
});

describe('variacion', () => {
  it('usa el mismo signo tipográfico', () => {
    expect(variacion(-8)).toBe('−8%');
    expect(variacion(12)).toBe('+12%');
    expect(variacion(0)).toBe('igual');
  });
});

describe('iniciales', () => {
  it('toma la inicial de las dos primeras palabras, como en el diseño', () => {
    expect(iniciales('Súper La Torre')).toBe('SL');
    expect(iniciales('Panadería San Martín')).toBe('PS');
    expect(iniciales('Sueldo julio')).toBe('SJ');
    expect(iniciales('Café El Injerto')).toBe('CE');
    expect(iniciales('Parqueo Zona 10')).toBe('PZ');
  });

  it('usa dos letras cuando solo hay una palabra', () => {
    expect(iniciales('Uber')).toBe('UB');
  });

  it('ignora la rayita de los títulos con proveedor', () => {
    expect(iniciales('Luz — EEGSA')).toBe('LE');
  });

  it('no revienta con un título vacío o solo símbolos', () => {
    expect(iniciales('')).toBe('··');
    expect(iniciales('###')).toBe('··');
  });
});

describe('tamanioArchivo', () => {
  it('redondea a la unidad que toca', () => {
    expect(tamanioArchivo(512)).toBe('512 B');
    expect(tamanioArchivo(24576)).toBe('24 KB');
    expect(tamanioArchivo(1572864)).toBe('1.5 MB');
  });
});

describe('fechas', () => {
  it('extrae el periodo de una fecha', () => {
    expect(periodoDe('2026-07-26')).toBe('2026-07');
  });

  it('cruza el cambio de año hacia atrás y hacia adelante', () => {
    expect(periodoAnterior('2026-01')).toBe('2025-12');
    expect(periodoSiguiente('2026-12')).toBe('2027-01');
    expect(periodoAnterior('2026-07')).toBe('2026-06');
  });

  it('nombra el periodo en español con mayúscula inicial', () => {
    expect(nombrePeriodo('2026-07')).toBe('Julio 2026');
    expect(nombrePeriodo('2026-12')).toBe('Diciembre 2026');
  });

  it('escribe la fecha larga como el diseño', () => {
    expect(fechaLarga('2026-07-26')).toBe('26 de julio');
    expect(fechaLarga('2026-07-05')).toBe('5 de julio');
  });

  it('cuenta bien los días del mes, incluidos los bisiestos', () => {
    expect(diasDelPeriodo('2026-07')).toBe(31);
    expect(diasDelPeriodo('2026-02')).toBe(28);
    expect(diasDelPeriodo('2028-02')).toBe(29);
    expect(diasDelPeriodo('2026-04')).toBe(30);
  });

  it('suma días cruzando meses y años', () => {
    expect(sumarDias('2026-07-31', 1)).toBe('2026-08-01');
    expect(sumarDias('2026-01-01', -1)).toBe('2025-12-31');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('devuelve el rango completo del periodo', () => {
    expect(rangoPeriodo('2026-02')).toEqual({ desde: '2026-02-01', hasta: '2026-02-28' });
  });
});
