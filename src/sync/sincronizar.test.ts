import { describe, expect, it } from 'vitest';
import { instante } from './sincronizar';

/**
 * El detalle que motiva esta prueba: los dos lados escriben el mismo instante
 * con formatos distintos. Si se comparan como texto, lo local gana todos los
 * empates y los cambios traídos del servidor se descartan en silencio, que es
 * justo el tipo de fallo que nadie nota hasta que faltan datos.
 */
describe('instante', () => {
  // Anotados como `string` a propósito: sin ello TypeScript los estrecha a
  // tipos literales y se queja de que la comparación no puede dar true.
  const navegador: string = '2026-07-28T20:00:00.000Z';
  const postgrest: string = '2026-07-28T20:00:00+00:00';

  it('reconoce como iguales los dos formatos del mismo momento', () => {
    expect(instante(navegador)).toBe(instante(postgrest));
  });

  it('comparados como texto NO son iguales — de ahí la función', () => {
    expect(navegador > postgrest).toBe(true);
    expect(navegador === postgrest).toBe(false);
  });

  it('ordena bien entre formatos distintos', () => {
    expect(instante('2026-07-28T21:00:00+00:00')).toBeGreaterThan(instante(navegador));
    expect(instante('2026-07-28T19:00:00+00:00')).toBeLessThan(instante(navegador));
  });

  it('respeta los desfases horarios', () => {
    // Las 14:00 en Guatemala (UTC−6) son las 20:00 UTC.
    expect(instante('2026-07-28T14:00:00-06:00')).toBe(instante(navegador));
  });

  it('trata lo vacío o inválido como el principio de los tiempos', () => {
    expect(instante(null)).toBe(0);
    expect(instante(undefined)).toBe(0);
    expect(instante('')).toBe(0);
    expect(instante('no es una fecha')).toBe(0);
  });
});
