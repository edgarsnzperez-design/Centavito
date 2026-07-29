import Dexie, { type Table } from 'dexie';
import type {
  Categoria,
  Cuenta,
  Exportacion,
  Movimiento,
  Perfil,
  Presupuesto,
} from './tipos';

/**
 * IndexedDB es la fuente de verdad inmediata: todo se escribe aquí primero y
 * la pantalla se actualiza al instante. Supabase recibe los cambios después,
 * cuando haya conexión (ver src/sync).
 */

export interface Meta {
  clave: string;
  valor: string | null;
}

export class BaseCentavo extends Dexie {
  perfiles!: Table<Perfil, string>;
  cuentas!: Table<Cuenta, string>;
  categorias!: Table<Categoria, string>;
  movimientos!: Table<Movimiento, string>;
  presupuestos!: Table<Presupuesto, string>;
  exportaciones!: Table<Exportacion, string>;
  meta!: Table<Meta, string>;

  constructor(nombre = 'centavo') {
    super(nombre);

    this.version(1).stores({
      perfiles: 'id, pendiente',
      cuentas: 'id, user_id, orden, pendiente',
      categorias: 'id, user_id, tipo, orden, pendiente',
      // [user_id+fecha] permite traer un mes completo de un solo golpe.
      movimientos:
        'id, user_id, fecha, tipo, categoria_id, cuenta_id, pendiente, [user_id+fecha]',
      presupuestos: 'id, user_id, periodo, categoria_id, pendiente, [periodo+categoria_id]',
      exportaciones: 'id, user_id, generado_en, pendiente',
      meta: 'clave',
    });
  }
}

export const db = new BaseCentavo();

// ── Utilidades compartidas por los repositorios ──────────────────────────

export function nuevoId(): string {
  return crypto.randomUUID();
}

export function ahora(): string {
  return new Date().toISOString();
}

/**
 * Sella una fila como modificada localmente. Todo lo que se escriba en la app
 * tiene que pasar por aquí: es lo que hace que la sincronía sepa qué subir.
 */
export function marcar<T extends { actualizado_en: string; pendiente: 0 | 1 }>(fila: T): T {
  return { ...fila, actualizado_en: ahora(), pendiente: 1 };
}

// ── Clave/valor para el estado de la sincronía ───────────────────────────

export async function leerMeta(clave: string): Promise<string | null> {
  const fila = await db.meta.get(clave);
  return fila?.valor ?? null;
}

export async function guardarMeta(clave: string, valor: string | null): Promise<void> {
  await db.meta.put({ clave, valor });
}

/** Borra todo lo local. Se usa al cerrar sesión. */
export async function vaciarBase(): Promise<void> {
  await db.transaction(
    'rw',
    [db.perfiles, db.cuentas, db.categorias, db.movimientos, db.presupuestos, db.exportaciones, db.meta],
    async () => {
      await Promise.all([
        db.perfiles.clear(),
        db.cuentas.clear(),
        db.categorias.clear(),
        db.movimientos.clear(),
        db.presupuestos.clear(),
        db.exportaciones.clear(),
        db.meta.clear(),
      ]);
    },
  );
}
