/**
 * Pruebas de la función api/atajo.ts.
 *
 * Cubren el manejo de la petición: configuración ausente, método
 * equivocado, cuerpo ilegible, token que falta y la respuesta al límite de
 * uso. Supabase va mockeado, así que lo que se comprueba es cómo reacciona
 * la función a lo que le devuelve la base, no la base misma.
 *
 * El contador en sí vive en SQL (0003_limite_atajos.sql) y se comprueba a
 * mano contra el proyecto desplegado: ahí lo que importa es que el
 * `for update` serialice de verdad, y eso no se puede simular aquí.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `vi.hoisted` porque la fábrica de `vi.mock` se eleva por encima de las
 * declaraciones del módulo y si no, no podría ver esta variable.
 */
const supabaseFalso = vi.hoisted(() => ({
  respuesta: { data: null as unknown, error: null as { message: string } | null },
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: async () => supabaseFalso.respuesta,
    from: () => {
      throw new Error('No debería consultarse ninguna tabla en estas pruebas.');
    },
  }),
}));

const CONFIGURADO = {
  SUPABASE_URL: 'https://ejemplo.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'llave-de-prueba',
};

/**
 * El módulo lee las variables de entorno al importarse, así que hay que
 * fijarlas antes y reimportarlo limpio en cada caso.
 */
async function cargarHandler(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [clave, valor] of Object.entries(env)) {
    vi.stubEnv(clave, valor ?? '');
  }
  const modulo = await import('../../api/atajo');
  return modulo.handler;
}

function peticion(metodo: string, cuerpo?: unknown): Request {
  return new Request('https://centavo.example/api/atajo', {
    method: metodo,
    ...(cuerpo === undefined
      ? {}
      : {
          headers: { 'content-type': 'application/json' },
          body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
        }),
  });
}

const CON_TOKEN = { token: 'lo-que-sea', tipo: 'gasto', monto: 45 };

beforeEach(() => {
  supabaseFalso.respuesta = { data: null, error: null };
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('api/atajo · manejo de la petición', () => {
  it('sin configuración avisa de qué falta, en vez de fallar en seco', async () => {
    const handler = await cargarHandler({
      SUPABASE_URL: undefined,
      VITE_SUPABASE_URL: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
    });

    const res = await handler(peticion('POST', { monto: 10 }));
    expect(res.status).toBe(500);

    const cuerpo = await res.json();
    expect(cuerpo.ok).toBe(false);
    expect(cuerpo.error).toContain('SUPABASE_SERVICE_ROLE_KEY');
  });

  it('rechaza los métodos que no sirven', async () => {
    const handler = await cargarHandler(CONFIGURADO);
    expect((await handler(peticion('DELETE'))).status).toBe(405);
  });

  it('pide el token cuando no viene por ninguna vía', async () => {
    const handler = await cargarHandler(CONFIGURADO);
    const res = await handler(peticion('POST', { tipo: 'gasto', monto: 45 }));

    expect(res.status).toBe(401);
    expect((await res.json()).error).toContain('token');
  });

  it('no confunde un cuerpo roto con un token que falta', async () => {
    const handler = await cargarHandler(CONFIGURADO);
    const res = await handler(peticion('POST', '{esto no es json'));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain('JSON');
  });

  it('nunca deja que una respuesta se quede en una caché intermedia', async () => {
    const handler = await cargarHandler(CONFIGURADO);
    const res = await handler(peticion('POST', { tipo: 'gasto', monto: 45 }));
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});

describe('api/atajo · llave y cuota', () => {
  it('un token desconocido y uno revocado se contestan igual', async () => {
    // La función de Postgres devuelve cero filas en ambos casos. Distinguir
    // confirmaría que el token llegó a ser válido alguna vez.
    supabaseFalso.respuesta = { data: [], error: null };

    const handler = await cargarHandler(CONFIGURADO);
    const res = await handler(peticion('POST', CON_TOKEN));

    expect(res.status).toBe(401);
    expect(res.headers.get('retry-after')).toBeNull();
  });

  it('pasado el límite por hora responde 429 y dice cuándo volver', async () => {
    supabaseFalso.respuesta = {
      data: [
        {
          llave_id: 'l1',
          usuario: 'u1',
          permitido: false,
          motivo: 'hora',
          espera_segundos: 900,
        },
      ],
      error: null,
    };

    const handler = await cargarHandler(CONFIGURADO);
    const res = await handler(peticion('POST', CON_TOKEN));

    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('900');

    const cuerpo = await res.json();
    expect(cuerpo.ok).toBe(false);
    expect(cuerpo.error).toContain('por hora');
    expect(cuerpo.error).toContain('15 minutos');
    expect(cuerpo.espera_segundos).toBe(900);
  });

  it('pasado el límite por día expresa la espera en horas y minutos', async () => {
    supabaseFalso.respuesta = {
      data: [
        {
          llave_id: 'l1',
          usuario: 'u1',
          permitido: false,
          motivo: 'dia',
          espera_segundos: 3900,
        },
      ],
      error: null,
    };

    const handler = await cargarHandler(CONFIGURADO);
    const res = await handler(peticion('POST', CON_TOKEN));

    expect(res.status).toBe(429);
    expect((await res.json()).error).toContain('1 hora y 5 minutos');
  });

  it('nunca anuncia una espera de cero segundos', async () => {
    // Si la ventana está a punto de vencer, `espera_segundos` puede llegar
    // en 0 y «vuelve en 0 minutos» no dice nada.
    supabaseFalso.respuesta = {
      data: [
        { llave_id: 'l1', usuario: 'u1', permitido: false, motivo: 'hora', espera_segundos: 0 },
      ],
      error: null,
    };

    const handler = await cargarHandler(CONFIGURADO);
    const res = await handler(peticion('POST', CON_TOKEN));

    expect(res.headers.get('retry-after')).toBe('1');
    expect((await res.json()).error).toContain('1 minuto');
  });

  it('un fallo de la base sale como 500, no como token inválido', async () => {
    supabaseFalso.respuesta = { data: null, error: { message: 'conexión perdida' } };

    const handler = await cargarHandler(CONFIGURADO);
    const res = await handler(peticion('POST', CON_TOKEN));

    expect(res.status).toBe(500);
    expect((await res.json()).error).toContain('conexión perdida');
  });
});
