/**
 * Sincronía entre IndexedDB y Supabase.
 *
 * El modelo es «local primero»: la app escribe siempre en Dexie y marca la
 * fila como pendiente. Este módulo se encarga, cuando hay red, de subir lo
 * pendiente y bajar lo que hayan cambiado otros dispositivos.
 *
 * Conflictos: gana la escritura más reciente según `actualizado_en`. Para una
 * app personal usada por una persona en dos o tres dispositivos, el conflicto
 * real (editar el mismo movimiento a la vez en dos sitios sin conexión) es
 * rarísimo, y montar un CRDT para cubrirlo no compensa. Lo que sí importa —y
 * está resuelto— es que ningún cambio se pierda en silencio: todo lo pendiente
 * se reintenta hasta que el servidor lo confirma.
 */

import { db, guardarMeta, leerMeta } from '../datos/db';
import type { Pendiente } from '../datos/tipos';
import { supabase } from '../supabase/cliente';

/** Las tablas se suben en este orden para respetar las claves foráneas. */
const TABLAS = [
  'perfiles',
  'cuentas',
  'categorias',
  'presupuestos',
  'movimientos',
  'exportaciones',
] as const;

type Tabla = (typeof TABLAS)[number];

/**
 * Compara dos instantes ISO en milisegundos, no como texto.
 *
 * Hace falta porque los dos lados escriben el mismo instante con formatos
 * distintos: el navegador genera «2026-07-28T20:00:00.000Z» y PostgREST
 * devuelve «2026-07-28T20:00:00+00:00». Comparadas como cadenas, la primera
 * sale siempre mayor —el «.» va después del «+»—, así que lo local ganaría
 * todos los empates y los cambios traídos del servidor se descartarían.
 */
export function instante(iso: string | null | undefined): number {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
}

export interface ResultadoSincronia {
  subidos: number;
  bajados: number;
  error: string | null;
}

let enCurso: Promise<ResultadoSincronia> | null = null;

/**
 * Ejecuta un ciclo completo. Si ya hay uno corriendo devuelve el mismo, para
 * que varios disparadores a la vez no provoquen carreras.
 */
export function sincronizar(userId: string): Promise<ResultadoSincronia> {
  if (enCurso) return enCurso;
  enCurso = ciclo(userId).finally(() => {
    enCurso = null;
  });
  return enCurso;
}

async function ciclo(userId: string): Promise<ResultadoSincronia> {
  if (!supabase) return { subidos: 0, bajados: 0, error: null };
  if (!navigator.onLine) return { subidos: 0, bajados: 0, error: 'sin conexión' };

  let subidos = 0;
  let bajados = 0;

  try {
    for (const tabla of TABLAS) {
      subidos += await subir(tabla, userId);
    }
    // La bajada no filtra por usuario: de eso ya se encargan las políticas RLS
    // del servidor, que solo devuelven las filas propias.
    for (const tabla of TABLAS) {
      bajados += await bajar(tabla);
    }
    await guardarMeta('ultima_sincronia', new Date().toISOString());
    return { subidos, bajados, error: null };
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : 'error desconocido';
    return { subidos, bajados, error: mensaje };
  }
}

// ── Subida ───────────────────────────────────────────────────────────────

async function subir(tabla: Tabla, userId: string): Promise<number> {
  if (!supabase) return 0;

  const pendientes = await db.table(tabla).where('pendiente').equals(1).toArray();
  const mias = pendientes.filter((f) => filaDe(f, userId));
  if (mias.length === 0) return 0;

  // `pendiente` es una marca local: no existe en Postgres y no debe viajar.
  const cargas = mias.map(({ pendiente: _pendiente, ...resto }) => resto);

  const { error } = await supabase.from(tabla).upsert(cargas, { onConflict: 'id' });
  if (error) throw new Error(`Al subir ${tabla}: ${error.message}`);

  // Solo se limpia la marca de las filas que no cambiaron mientras subían.
  await db.transaction('rw', db.table(tabla), async () => {
    for (const fila of mias) {
      const actual = await db.table(tabla).get(fila.id);
      if (actual && actual.actualizado_en === fila.actualizado_en) {
        await db.table(tabla).put({ ...actual, pendiente: 0 as Pendiente });
      }
    }
  });

  return mias.length;
}

function filaDe(fila: Record<string, unknown>, userId: string): boolean {
  // El perfil se identifica por `id`; el resto por `user_id`.
  return fila.user_id === userId || fila.id === userId;
}

// ── Bajada ───────────────────────────────────────────────────────────────

async function bajar(tabla: Tabla): Promise<number> {
  if (!supabase) return 0;

  const clave = `ultimo_pull_${tabla}`;
  const desde = (await leerMeta(clave)) ?? '1970-01-01T00:00:00.000Z';

  const { data, error } = await supabase
    .from(tabla)
    .select('*')
    .gt('actualizado_en', desde)
    .order('actualizado_en', { ascending: true });

  if (error) throw new Error(`Al bajar ${tabla}: ${error.message}`);
  if (!data || data.length === 0) return 0;

  let aplicados = 0;
  let masReciente = desde;

  await db.transaction('rw', db.table(tabla), async () => {
    for (const remota of data as Array<Record<string, unknown>>) {
      const id = remota.id as string;
      const actualizadoRemoto = remota.actualizado_en as string;
      if (instante(actualizadoRemoto) > instante(masReciente)) masReciente = actualizadoRemoto;

      const local = await db.table(tabla).get(id);

      // Si lo local está pendiente y es igual de nuevo o más, se conserva: se
      // subirá en el siguiente ciclo y será entonces la versión buena.
      if (
        local &&
        local.pendiente === 1 &&
        instante(local.actualizado_en) >= instante(actualizadoRemoto)
      ) {
        continue;
      }

      await db.table(tabla).put({ ...remota, pendiente: 0 as Pendiente });
      aplicados += 1;
    }
  });

  await guardarMeta(clave, masReciente);
  return aplicados;
}

// ── Cuántos cambios quedan por subir ─────────────────────────────────────

export async function contarPendientes(): Promise<number> {
  const conteos = await Promise.all(
    TABLAS.map((t) => db.table(t).where('pendiente').equals(1).count()),
  );
  return conteos.reduce((s, n) => s + n, 0);
}

export async function ultimaSincronia(): Promise<string | null> {
  return leerMeta('ultima_sincronia');
}
