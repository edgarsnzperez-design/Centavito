/**
 * Datos iniciales de una cuenta nueva y el juego de datos de ejemplo.
 *
 * Los colores no son inventados: salen de las rampas del documento de diseño,
 * asignados a las mismas categorías que aparecen en el video.
 */

import { db } from './db';
import {
  crearCategoria,
  crearCuenta,
  crearMovimiento,
  fijarPresupuesto,
  listarCategorias,
  listarCuentas,
} from './repos';
import type { TipoCuenta, TipoMovimiento } from './tipos';

interface PlantillaCategoria {
  nombre: string;
  tipo: TipoMovimiento;
  color: string;
  tinte: string;
  tinta_icono: string;
}

export const CATEGORIAS_POR_DEFECTO: PlantillaCategoria[] = [
  {
    nombre: 'Comida',
    tipo: 'gasto',
    color: 'var(--color-accent-500)',
    tinte: 'var(--color-accent-200)',
    tinta_icono: 'var(--color-accent-800)',
  },
  {
    nombre: 'Servicios',
    tipo: 'gasto',
    color: 'var(--color-accent-700)',
    tinte: 'var(--color-accent-200)',
    tinta_icono: 'var(--color-accent-800)',
  },
  {
    nombre: 'Transporte',
    tipo: 'gasto',
    color: 'var(--color-accent-2-500)',
    tinte: 'var(--color-accent-2-200)',
    tinta_icono: 'var(--color-accent-2-800)',
  },
  {
    nombre: 'Salud',
    tipo: 'gasto',
    color: 'var(--color-neutral-400)',
    tinte: 'var(--color-neutral-200)',
    tinta_icono: 'var(--color-neutral-700)',
  },
  {
    nombre: 'Ocio',
    tipo: 'gasto',
    color: 'var(--color-accent-2-300)',
    tinte: 'var(--color-accent-2-200)',
    tinta_icono: 'var(--color-accent-2-800)',
  },
  {
    nombre: 'Ahorro',
    tipo: 'gasto',
    color: 'var(--color-accent-2-600)',
    tinte: 'var(--color-accent-2-300)',
    tinta_icono: 'var(--color-accent-2-800)',
  },
  {
    nombre: 'Salario',
    tipo: 'ingreso',
    color: 'var(--color-accent-2-600)',
    tinte: 'var(--color-accent-2-200)',
    tinta_icono: 'var(--color-accent-2-800)',
  },
  {
    nombre: 'Extras',
    tipo: 'ingreso',
    color: 'var(--color-accent-2-400)',
    tinte: 'var(--color-accent-2-200)',
    tinta_icono: 'var(--color-accent-2-800)',
  },
];

/** Paleta que se ofrece al crear una categoría nueva. */
export const COLORES_CATEGORIA: PlantillaCategoria[] = [
  {
    nombre: 'Terracota',
    tipo: 'gasto',
    color: 'var(--color-accent-500)',
    tinte: 'var(--color-accent-200)',
    tinta_icono: 'var(--color-accent-800)',
  },
  {
    nombre: 'Ladrillo',
    tipo: 'gasto',
    color: 'var(--color-accent-700)',
    tinte: 'var(--color-accent-200)',
    tinta_icono: 'var(--color-accent-800)',
  },
  {
    nombre: 'Salvia',
    tipo: 'gasto',
    color: 'var(--color-accent-2-500)',
    tinte: 'var(--color-accent-2-200)',
    tinta_icono: 'var(--color-accent-2-800)',
  },
  {
    nombre: 'Musgo',
    tipo: 'gasto',
    color: 'var(--color-accent-2-700)',
    tinte: 'var(--color-accent-2-200)',
    tinta_icono: 'var(--color-accent-2-800)',
  },
  {
    nombre: 'Arena',
    tipo: 'gasto',
    color: 'var(--color-neutral-400)',
    tinte: 'var(--color-neutral-200)',
    tinta_icono: 'var(--color-neutral-700)',
  },
  {
    nombre: 'Durazno',
    tipo: 'gasto',
    color: 'var(--color-accent-400)',
    tinte: 'var(--color-accent-100)',
    tinta_icono: 'var(--color-accent-700)',
  },
];

export const TINTES_CUENTA = [
  'var(--color-accent-2-300)',
  'var(--color-accent-300)',
  'var(--color-neutral-300)',
  'var(--color-accent-2-400)',
  'var(--color-accent-400)',
];

export const ETIQUETA_TIPO_CUENTA: Record<TipoCuenta, string> = {
  ahorro: 'Cuenta de ahorro',
  credito: 'Tarjeta de crédito',
  efectivo: 'Efectivo',
};

/**
 * Prepara una cuenta recién creada: las categorías del diseño y una cuenta de
 * efectivo, porque sin al menos una cuenta la pantalla de registrar movimiento
 * no tiene nada que seleccionar.
 *
 * Es idempotente: si ya hay categorías, no hace nada.
 */
export async function sembrarCuentaNueva(userId: string): Promise<void> {
  const yaHay = await listarCategorias(userId);
  if (yaHay.length > 0) return;

  for (const [i, plantilla] of CATEGORIAS_POR_DEFECTO.entries()) {
    await crearCategoria(userId, { ...plantilla, orden: i + 1 });
  }

  const cuentas = await listarCuentas(userId);
  if (cuentas.length === 0) {
    await crearCuenta(userId, {
      nombre: 'Efectivo',
      tipo: 'efectivo',
      saldo_inicial: 0,
      tinte: 'var(--color-neutral-300)',
      orden: 1,
    });
  }
}

/**
 * Carga el juego de datos del video: tres cuentas, ocho movimientos de julio
 * de 2026 y los presupuestos del mockup. Sirve para ver la app llena sin tener
 * que teclear nada.
 */
export async function cargarDatosDeEjemplo(userId: string): Promise<void> {
  await sembrarCuentaNueva(userId);

  const categorias = await listarCategorias(userId);
  const porNombre = new Map(categorias.map((c) => [c.nombre, c.id]));

  const cuentasExistentes = await listarCuentas(userId);
  const cuentaPorNombre = new Map(cuentasExistentes.map((c) => [c.nombre, c.id]));

  const asegurarCuenta = async (
    nombre: string,
    tipo: TipoCuenta,
    saldo: number,
    tinte: string,
    corte: number | null = null,
  ) => {
    const existente = cuentaPorNombre.get(nombre);
    if (existente) return existente;
    const cuenta = await crearCuenta(userId, {
      nombre,
      tipo,
      saldo_inicial: saldo,
      tinte,
      corte_dia: corte,
    });
    cuentaPorNombre.set(nombre, cuenta.id);
    return cuenta.id;
  };

  const banrural = await asegurarCuenta('Banrural', 'ahorro', 3710.3, 'var(--color-accent-2-300)');
  const bac = await asegurarCuenta('Tarjeta BAC', 'credito', -1367.9, 'var(--color-accent-300)', 5);
  const efectivo = await asegurarCuenta('Efectivo', 'efectivo', 836, 'var(--color-neutral-300)');

  const movimientos = [
    ['2026-07-26', 'Súper La Torre', 'gasto', 'Comida', bac, 412.5],
    ['2026-07-26', 'Panadería San Martín', 'gasto', 'Comida', efectivo, 38],
    ['2026-07-25', 'Sueldo julio', 'ingreso', 'Salario', banrural, 8500],
    ['2026-07-25', 'Uber al trabajo', 'gasto', 'Transporte', efectivo, 38],
    ['2026-07-24', 'Café El Injerto', 'gasto', 'Comida', bac, 65],
    ['2026-07-23', 'Luz — EEGSA', 'gasto', 'Servicios', banrural, 285.4],
    ['2026-07-22', 'Farmacia Galeno', 'gasto', 'Salud', efectivo, 120],
    ['2026-07-18', 'Freelance diseño', 'ingreso', 'Extras', banrural, 1200],
  ] as const;

  for (const [fecha, titulo, tipo, categoria, cuentaId, monto] of movimientos) {
    await crearMovimiento(userId, {
      fecha,
      titulo,
      tipo,
      categoria_id: porNombre.get(categoria) ?? null,
      cuenta_id: cuentaId,
      monto,
    });
  }

  const presupuestos: Array<[string, number]> = [
    ['Comida', 1800],
    ['Transporte', 600],
    ['Servicios', 900],
    ['Ocio', 400],
    ['Salud', 500],
    ['Ahorro', 1000],
  ];

  for (const [nombre, monto] of presupuestos) {
    const id = porNombre.get(nombre);
    if (id) await fijarPresupuesto(userId, id, '2026-07', monto);
  }
}

/** Deja la cuenta sin movimientos ni presupuestos, conservando la estructura. */
export async function borrarTodosLosMovimientos(userId: string): Promise<void> {
  const instante = new Date().toISOString();
  await db.transaction('rw', [db.movimientos, db.presupuestos], async () => {
    const movimientos = await db.movimientos.where('user_id').equals(userId).toArray();
    await db.movimientos.bulkPut(
      movimientos
        .filter((m) => m.borrado_en === null)
        .map((m) => ({ ...m, borrado_en: instante, actualizado_en: instante, pendiente: 1 as const })),
    );

    const presupuestos = await db.presupuestos.where('user_id').equals(userId).toArray();
    await db.presupuestos.bulkPut(
      presupuestos
        .filter((p) => p.borrado_en === null)
        .map((p) => ({ ...p, borrado_en: instante, actualizado_en: instante, pendiente: 1 as const })),
    );
  });
}
