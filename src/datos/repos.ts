/**
 * Operaciones de lectura y escritura sobre la base local.
 *
 * Regla única: nada escribe en Dexie sin pasar por aquí, para que ninguna fila
 * se quede sin `actualizado_en` ni sin la marca de pendiente que alimenta la
 * sincronía. Los borrados son suaves por la misma razón.
 */

import { ahora, db, marcar, nuevoId } from './db';
import type {
  Categoria,
  Cuenta,
  Exportacion,
  FormatoExport,
  Movimiento,
  Perfil,
  Presupuesto,
  TipoCuenta,
  TipoMovimiento,
} from './tipos';

// ── Perfil ───────────────────────────────────────────────────────────────

export async function obtenerPerfil(userId: string): Promise<Perfil | undefined> {
  return db.perfiles.get(userId);
}

export async function crearPerfil(datos: {
  id: string;
  nombre: string;
  correo: string;
  telefono?: string | null;
}): Promise<Perfil> {
  const instante = ahora();
  const perfil: Perfil = {
    id: datos.id,
    nombre: datos.nombre,
    correo: datos.correo,
    telefono: datos.telefono ?? null,
    moneda: 'GTQ',
    recordatorio_hora: null,
    export_auto: false,
    export_formato: 'xlsx',
    export_centavos: true,
    onboarding_completo: false,
    creado_en: instante,
    actualizado_en: instante,
    pendiente: 1,
  };
  await db.perfiles.put(perfil);
  return perfil;
}

export async function actualizarPerfil(
  userId: string,
  cambios: Partial<Omit<Perfil, 'id' | 'creado_en' | 'actualizado_en' | 'pendiente'>>,
): Promise<void> {
  const actual = await db.perfiles.get(userId);
  if (!actual) return;
  await db.perfiles.put(marcar({ ...actual, ...cambios }));
}

// ── Cuentas ──────────────────────────────────────────────────────────────

export async function listarCuentas(userId: string): Promise<Cuenta[]> {
  const todas = await db.cuentas.where('user_id').equals(userId).toArray();
  return todas.filter((c) => c.borrado_en === null).sort((a, b) => a.orden - b.orden);
}

export async function crearCuenta(
  userId: string,
  datos: {
    nombre: string;
    tipo: TipoCuenta;
    saldo_inicial: number;
    tinte: string;
    corte_dia?: number | null;
    orden?: number;
  },
): Promise<Cuenta> {
  const instante = ahora();
  const existentes = await listarCuentas(userId);
  const cuenta: Cuenta = {
    id: nuevoId(),
    user_id: userId,
    nombre: datos.nombre,
    tipo: datos.tipo,
    saldo_inicial: datos.saldo_inicial,
    tinte: datos.tinte,
    corte_dia: datos.corte_dia ?? null,
    orden: datos.orden ?? existentes.length + 1,
    creado_en: instante,
    actualizado_en: instante,
    borrado_en: null,
    pendiente: 1,
  };
  await db.cuentas.put(cuenta);
  return cuenta;
}

export async function actualizarCuenta(
  id: string,
  cambios: Partial<Omit<Cuenta, 'id' | 'user_id' | 'creado_en' | 'actualizado_en' | 'pendiente'>>,
): Promise<void> {
  const actual = await db.cuentas.get(id);
  if (!actual) return;
  await db.cuentas.put(marcar({ ...actual, ...cambios }));
}

/**
 * Borrado suave. Los movimientos que apuntaban a la cuenta se quedan sin
 * cuenta en vez de desaparecer: perder historial por reordenar cuentas sería
 * mucho peor que ver un movimiento sin método de pago.
 */
export async function borrarCuenta(id: string): Promise<void> {
  const actual = await db.cuentas.get(id);
  if (!actual) return;

  await db.transaction('rw', [db.cuentas, db.movimientos], async () => {
    await db.cuentas.put(marcar({ ...actual, borrado_en: ahora() }));
    const afectados = await db.movimientos.where('cuenta_id').equals(id).toArray();
    await db.movimientos.bulkPut(afectados.map((m) => marcar({ ...m, cuenta_id: null })));
  });
}

// ── Categorías ───────────────────────────────────────────────────────────

export async function listarCategorias(userId: string): Promise<Categoria[]> {
  const todas = await db.categorias.where('user_id').equals(userId).toArray();
  return todas.filter((c) => c.borrado_en === null).sort((a, b) => a.orden - b.orden);
}

export async function crearCategoria(
  userId: string,
  datos: {
    nombre: string;
    tipo: TipoMovimiento;
    color: string;
    tinte: string;
    tinta_icono: string;
    orden?: number;
  },
): Promise<Categoria> {
  const instante = ahora();
  const existentes = await listarCategorias(userId);
  const categoria: Categoria = {
    id: nuevoId(),
    user_id: userId,
    nombre: datos.nombre,
    tipo: datos.tipo,
    color: datos.color,
    tinte: datos.tinte,
    tinta_icono: datos.tinta_icono,
    orden: datos.orden ?? existentes.length + 1,
    archivada: false,
    creado_en: instante,
    actualizado_en: instante,
    borrado_en: null,
    pendiente: 1,
  };
  await db.categorias.put(categoria);
  return categoria;
}

export async function actualizarCategoria(
  id: string,
  cambios: Partial<Omit<Categoria, 'id' | 'user_id' | 'creado_en' | 'actualizado_en' | 'pendiente'>>,
): Promise<void> {
  const actual = await db.categorias.get(id);
  if (!actual) return;
  await db.categorias.put(marcar({ ...actual, ...cambios }));
}

/** Borra la categoría y, con ella, sus presupuestos. Los movimientos se quedan. */
export async function borrarCategoria(id: string): Promise<void> {
  const actual = await db.categorias.get(id);
  if (!actual) return;
  const instante = ahora();

  await db.transaction('rw', [db.categorias, db.movimientos, db.presupuestos], async () => {
    await db.categorias.put(marcar({ ...actual, borrado_en: instante }));

    const presupuestos = await db.presupuestos.where('categoria_id').equals(id).toArray();
    await db.presupuestos.bulkPut(
      presupuestos
        .filter((p) => p.borrado_en === null)
        .map((p) => marcar({ ...p, borrado_en: instante })),
    );

    const movimientos = await db.movimientos.where('categoria_id').equals(id).toArray();
    await db.movimientos.bulkPut(movimientos.map((m) => marcar({ ...m, categoria_id: null })));
  });
}

// ── Movimientos ──────────────────────────────────────────────────────────

export async function listarMovimientos(userId: string): Promise<Movimiento[]> {
  const todos = await db.movimientos.where('user_id').equals(userId).toArray();
  return todos.filter((m) => m.borrado_en === null).sort(porFechaDesc);
}

export async function movimientosDelPeriodo(
  userId: string,
  periodo: string,
): Promise<Movimiento[]> {
  const todos = await db.movimientos
    .where('[user_id+fecha]')
    .between([userId, `${periodo}-00`], [userId, `${periodo}-32`])
    .toArray();
  return todos.filter((m) => m.borrado_en === null).sort(porFechaDesc);
}

function porFechaDesc(a: Movimiento, b: Movimiento): number {
  if (a.fecha !== b.fecha) return b.fecha.localeCompare(a.fecha);
  return b.creado_en.localeCompare(a.creado_en);
}

export async function obtenerMovimiento(id: string): Promise<Movimiento | undefined> {
  const m = await db.movimientos.get(id);
  return m?.borrado_en === null ? m : undefined;
}

export async function crearMovimiento(
  userId: string,
  datos: {
    fecha: string;
    titulo: string;
    nota?: string | null;
    tipo: TipoMovimiento;
    categoria_id: string | null;
    cuenta_id: string | null;
    monto: number;
  },
): Promise<Movimiento> {
  const instante = ahora();
  const movimiento: Movimiento = {
    id: nuevoId(),
    user_id: userId,
    fecha: datos.fecha,
    titulo: datos.titulo.trim(),
    nota: datos.nota?.trim() || null,
    tipo: datos.tipo,
    categoria_id: datos.categoria_id,
    cuenta_id: datos.cuenta_id,
    // El signo lo lleva `tipo`; el monto se guarda siempre en positivo.
    monto: Math.abs(datos.monto),
    creado_en: instante,
    actualizado_en: instante,
    borrado_en: null,
    pendiente: 1,
  };
  await db.movimientos.put(movimiento);
  return movimiento;
}

export async function actualizarMovimiento(
  id: string,
  cambios: Partial<Omit<Movimiento, 'id' | 'user_id' | 'creado_en' | 'actualizado_en' | 'pendiente'>>,
): Promise<void> {
  const actual = await db.movimientos.get(id);
  if (!actual) return;
  const siguiente = { ...actual, ...cambios };
  if (cambios.monto !== undefined) siguiente.monto = Math.abs(cambios.monto);
  if (cambios.titulo !== undefined) siguiente.titulo = cambios.titulo.trim();
  await db.movimientos.put(marcar(siguiente));
}

export async function borrarMovimiento(id: string): Promise<void> {
  const actual = await db.movimientos.get(id);
  if (!actual) return;
  await db.movimientos.put(marcar({ ...actual, borrado_en: ahora() }));
}

// ── Presupuestos ─────────────────────────────────────────────────────────

export async function listarPresupuestos(userId: string, periodo: string): Promise<Presupuesto[]> {
  const todos = await db.presupuestos.where('periodo').equals(periodo).toArray();
  return todos.filter((p) => p.user_id === userId && p.borrado_en === null);
}

/**
 * Crea o actualiza el presupuesto de una categoría en un periodo. Un monto de
 * 0 o menos equivale a quitar el presupuesto.
 */
export async function fijarPresupuesto(
  userId: string,
  categoriaId: string,
  periodo: string,
  monto: number,
): Promise<void> {
  const existentes = await db.presupuestos
    .where('[periodo+categoria_id]')
    .equals([periodo, categoriaId])
    .toArray();
  const actual = existentes.find((p) => p.user_id === userId && p.borrado_en === null);

  if (monto <= 0) {
    if (actual) await db.presupuestos.put(marcar({ ...actual, borrado_en: ahora() }));
    return;
  }

  if (actual) {
    await db.presupuestos.put(marcar({ ...actual, monto }));
    return;
  }

  const instante = ahora();
  await db.presupuestos.put({
    id: nuevoId(),
    user_id: userId,
    categoria_id: categoriaId,
    periodo,
    monto,
    creado_en: instante,
    actualizado_en: instante,
    borrado_en: null,
    pendiente: 1,
  });
}

/**
 * Copia los presupuestos de un periodo al siguiente. Sin esto habría que
 * volver a teclearlos cada mes, que es la manera más rápida de que alguien
 * deje de usar la app.
 */
export async function copiarPresupuestos(
  userId: string,
  desde: string,
  hacia: string,
): Promise<number> {
  const origen = await listarPresupuestos(userId, desde);
  const destino = await listarPresupuestos(userId, hacia);
  const yaTiene = new Set(destino.map((p) => p.categoria_id));

  const nuevos = origen
    .filter((p) => !yaTiene.has(p.categoria_id))
    .map((p) => {
      const instante = ahora();
      return {
        id: nuevoId(),
        user_id: userId,
        categoria_id: p.categoria_id,
        periodo: hacia,
        monto: p.monto,
        creado_en: instante,
        actualizado_en: instante,
        borrado_en: null,
        pendiente: 1 as const,
      };
    });

  if (nuevos.length > 0) await db.presupuestos.bulkPut(nuevos);
  return nuevos.length;
}

// ── Exportaciones ────────────────────────────────────────────────────────

export async function listarExportaciones(userId: string, limite = 6): Promise<Exportacion[]> {
  const todas = await db.exportaciones.where('user_id').equals(userId).toArray();
  return todas
    .filter((e) => e.borrado_en === null)
    .sort((a, b) => b.generado_en.localeCompare(a.generado_en))
    .slice(0, limite);
}

export async function registrarExportacion(
  userId: string,
  datos: { nombre: string; formato: FormatoExport; bytes: number },
): Promise<void> {
  const instante = ahora();
  await db.exportaciones.put({
    id: nuevoId(),
    user_id: userId,
    nombre: datos.nombre,
    formato: datos.formato,
    bytes: datos.bytes,
    generado_en: instante,
    creado_en: instante,
    actualizado_en: instante,
    borrado_en: null,
    pendiente: 1,
  });
}
