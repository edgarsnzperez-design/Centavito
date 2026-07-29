import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, vaciarBase } from './db';
import {
  actualizarMovimiento,
  borrarCategoria,
  borrarCuenta,
  borrarMovimiento,
  copiarPresupuestos,
  crearCategoria,
  crearCuenta,
  crearMovimiento,
  fijarPresupuesto,
  listarCategorias,
  listarCuentas,
  listarMovimientos,
  listarPresupuestos,
  movimientosDelPeriodo,
} from './repos';
import { cargarDatosDeEjemplo, sembrarCuentaNueva } from './semilla';
import { delPeriodo, resumenMes } from '../dominio/calculos';

const USUARIO = 'usuario-de-prueba';

beforeEach(async () => {
  await vaciarBase();
});

describe('semilla', () => {
  it('crea las categorías del diseño y una cuenta para poder empezar', async () => {
    await sembrarCuentaNueva(USUARIO);

    const categorias = await listarCategorias(USUARIO);
    expect(categorias.map((c) => c.nombre)).toEqual([
      'Comida',
      'Servicios',
      'Transporte',
      'Salud',
      'Ocio',
      'Ahorro',
      'Salario',
      'Extras',
    ]);
    expect(categorias.filter((c) => c.tipo === 'ingreso')).toHaveLength(2);

    const cuentas = await listarCuentas(USUARIO);
    expect(cuentas).toHaveLength(1);
    expect(cuentas[0]?.nombre).toBe('Efectivo');
  });

  it('es idempotente: llamarla dos veces no duplica nada', async () => {
    await sembrarCuentaNueva(USUARIO);
    await sembrarCuentaNueva(USUARIO);
    expect(await listarCategorias(USUARIO)).toHaveLength(8);
    expect(await listarCuentas(USUARIO)).toHaveLength(1);
  });
});

describe('datos de ejemplo', () => {
  it('reproduce los números del video', async () => {
    await cargarDatosDeEjemplo(USUARIO);

    const movimientos = await listarMovimientos(USUARIO);
    expect(movimientos).toHaveLength(8);

    const julio = delPeriodo(movimientos, '2026-07');
    const { ingresos, gastos, saldo } = resumenMes(julio);
    expect(ingresos).toBe(9700);
    expect(gastos).toBeCloseTo(958.9, 2);
    expect(saldo).toBeCloseTo(8741.1, 2);

    const cuentas = await listarCuentas(USUARIO);
    expect(cuentas.map((c) => c.nombre).sort()).toEqual(['Banrural', 'Efectivo', 'Tarjeta BAC']);

    const presupuestos = await listarPresupuestos(USUARIO, '2026-07');
    expect(presupuestos).toHaveLength(6);
  });
});

describe('movimientos', () => {
  it('guarda el monto en positivo aunque llegue negativo', async () => {
    const m = await crearMovimiento(USUARIO, {
      fecha: '2026-07-26',
      titulo: 'Súper',
      tipo: 'gasto',
      categoria_id: null,
      cuenta_id: null,
      monto: -412.5,
    });
    expect(m.monto).toBe(412.5);
    expect(m.tipo).toBe('gasto');
  });

  it('recorta espacios del título y convierte una nota vacía en null', async () => {
    const m = await crearMovimiento(USUARIO, {
      fecha: '2026-07-26',
      titulo: '  Súper La Torre  ',
      nota: '   ',
      tipo: 'gasto',
      categoria_id: null,
      cuenta_id: null,
      monto: 10,
    });
    expect(m.titulo).toBe('Súper La Torre');
    expect(m.nota).toBeNull();
  });

  it('trae solo el periodo pedido', async () => {
    await cargarDatosDeEjemplo(USUARIO);
    await crearMovimiento(USUARIO, {
      fecha: '2026-06-15',
      titulo: 'Junio',
      tipo: 'gasto',
      categoria_id: null,
      cuenta_id: null,
      monto: 50,
    });

    expect(await movimientosDelPeriodo(USUARIO, '2026-07')).toHaveLength(8);
    expect(await movimientosDelPeriodo(USUARIO, '2026-06')).toHaveLength(1);
  });

  it('el borrado es suave y deja de listarse', async () => {
    const m = await crearMovimiento(USUARIO, {
      fecha: '2026-07-26',
      titulo: 'X',
      tipo: 'gasto',
      categoria_id: null,
      cuenta_id: null,
      monto: 10,
    });
    await borrarMovimiento(m.id);

    expect(await listarMovimientos(USUARIO)).toHaveLength(0);
    const crudo = await db.movimientos.get(m.id);
    expect(crudo?.borrado_en).not.toBeNull();
    // Tiene que quedar pendiente para que el borrado llegue al servidor.
    expect(crudo?.pendiente).toBe(1);
  });

  it('actualizar sella la fila como pendiente', async () => {
    const m = await crearMovimiento(USUARIO, {
      fecha: '2026-07-26',
      titulo: 'X',
      tipo: 'gasto',
      categoria_id: null,
      cuenta_id: null,
      monto: 10,
    });
    await db.movimientos.put({ ...m, pendiente: 0 });

    await actualizarMovimiento(m.id, { monto: 25, titulo: '  Y  ' });
    const actualizado = await db.movimientos.get(m.id);
    expect(actualizado?.monto).toBe(25);
    expect(actualizado?.titulo).toBe('Y');
    expect(actualizado?.pendiente).toBe(1);
  });
});

describe('borrado de cuentas y categorías', () => {
  it('borrar una cuenta deja huérfanos sus movimientos, no los elimina', async () => {
    const cuenta = await crearCuenta(USUARIO, {
      nombre: 'Efectivo',
      tipo: 'efectivo',
      saldo_inicial: 100,
      tinte: 'var(--color-neutral-300)',
    });
    await crearMovimiento(USUARIO, {
      fecha: '2026-07-26',
      titulo: 'Pan',
      tipo: 'gasto',
      categoria_id: null,
      cuenta_id: cuenta.id,
      monto: 10,
    });

    await borrarCuenta(cuenta.id);

    expect(await listarCuentas(USUARIO)).toHaveLength(0);
    const movimientos = await listarMovimientos(USUARIO);
    expect(movimientos).toHaveLength(1);
    expect(movimientos[0]?.cuenta_id).toBeNull();
  });

  it('borrar una categoría se lleva sus presupuestos pero no sus movimientos', async () => {
    const categoria = await crearCategoria(USUARIO, {
      nombre: 'Comida',
      tipo: 'gasto',
      color: 'var(--color-accent-500)',
      tinte: 'var(--color-accent-200)',
      tinta_icono: 'var(--color-accent-800)',
    });
    await fijarPresupuesto(USUARIO, categoria.id, '2026-07', 1800);
    await crearMovimiento(USUARIO, {
      fecha: '2026-07-26',
      titulo: 'Súper',
      tipo: 'gasto',
      categoria_id: categoria.id,
      cuenta_id: null,
      monto: 412.5,
    });

    await borrarCategoria(categoria.id);

    expect(await listarCategorias(USUARIO)).toHaveLength(0);
    expect(await listarPresupuestos(USUARIO, '2026-07')).toHaveLength(0);
    const movimientos = await listarMovimientos(USUARIO);
    expect(movimientos).toHaveLength(1);
    expect(movimientos[0]?.categoria_id).toBeNull();
  });
});

describe('presupuestos', () => {
  it('fijar dos veces actualiza en vez de duplicar', async () => {
    const categoria = await crearCategoria(USUARIO, {
      nombre: 'Comida',
      tipo: 'gasto',
      color: 'c',
      tinte: 't',
      tinta_icono: 'ti',
    });

    await fijarPresupuesto(USUARIO, categoria.id, '2026-07', 1800);
    await fijarPresupuesto(USUARIO, categoria.id, '2026-07', 2000);

    const lista = await listarPresupuestos(USUARIO, '2026-07');
    expect(lista).toHaveLength(1);
    expect(lista[0]?.monto).toBe(2000);
  });

  it('un monto de cero quita el presupuesto', async () => {
    const categoria = await crearCategoria(USUARIO, {
      nombre: 'Comida',
      tipo: 'gasto',
      color: 'c',
      tinte: 't',
      tinta_icono: 'ti',
    });
    await fijarPresupuesto(USUARIO, categoria.id, '2026-07', 1800);
    await fijarPresupuesto(USUARIO, categoria.id, '2026-07', 0);

    expect(await listarPresupuestos(USUARIO, '2026-07')).toHaveLength(0);
  });

  it('copia los presupuestos al mes siguiente sin pisar los que ya existen', async () => {
    await cargarDatosDeEjemplo(USUARIO);
    const categorias = await listarCategorias(USUARIO);
    const comida = categorias.find((c) => c.nombre === 'Comida');
    expect(comida).toBeDefined();

    await fijarPresupuesto(USUARIO, comida?.id as string, '2026-08', 999);
    const copiados = await copiarPresupuestos(USUARIO, '2026-07', '2026-08');

    expect(copiados).toBe(5); // los 6 de julio menos Comida, que ya estaba
    const agosto = await listarPresupuestos(USUARIO, '2026-08');
    expect(agosto).toHaveLength(6);
    expect(agosto.find((p) => p.categoria_id === comida?.id)?.monto).toBe(999);
  });
});
