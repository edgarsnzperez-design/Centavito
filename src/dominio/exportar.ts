/**
 * Generación del archivo de Excel.
 *
 * Es una adaptación del `exportar()` que ya traía el documento de diseño: las
 * mismas tres hojas y los mismos anchos de columna, pero con los datos reales
 * del usuario en vez de las ocho filas de ejemplo.
 */

import * as XLSX from 'xlsx';
import type { Categoria, Cuenta, FormatoExport, Movimiento, Presupuesto } from '../datos/tipos';
import { estadoPresupuestos, resumenMes } from './calculos';
import { nombreMes, nombrePeriodo } from './fechas';

export interface OpcionesExport {
  periodo: string;
  formato: FormatoExport;
  centavos: boolean;
  movimientos: Movimiento[];
  categorias: Categoria[];
  cuentas: Cuenta[];
  presupuestos: Presupuesto[];
}

export interface ArchivoExportado {
  nombre: string;
  bytes: number;
}

export function nombreArchivo(periodo: string, formato: FormatoExport): string {
  return `Finanzas-${nombreMes(periodo)}-${periodo.slice(0, 4)}.${formato}`;
}

/** Construye el libro. Separado de la descarga para poder probarlo. */
export function construirLibro(opciones: OpcionesExport): XLSX.WorkBook {
  const { periodo, formato, centavos, movimientos, categorias, cuentas, presupuestos } = opciones;

  const decimales = centavos ? 2 : 0;
  const porCategoria = new Map(categorias.map((c) => [c.id, c.nombre]));
  const porCuenta = new Map(cuentas.map((c) => [c.id, c.nombre]));

  const ordenados = [...movimientos].sort((a, b) => a.fecha.localeCompare(b.fecha));

  const filas = ordenados.map((m) => ({
    Fecha: m.fecha,
    Descripción: m.titulo,
    Tipo: m.tipo === 'gasto' ? 'Gasto' : 'Ingreso',
    Categoría: m.categoria_id ? (porCategoria.get(m.categoria_id) ?? '') : '',
    'Cuenta / método': m.cuenta_id ? (porCuenta.get(m.cuenta_id) ?? '') : '',
    Nota: m.nota ?? '',
    // El signo se aplica aquí: en la base el monto siempre es positivo.
    'Monto (Q)': Number((m.tipo === 'gasto' ? -m.monto : m.monto).toFixed(decimales)),
  }));

  const libro = XLSX.utils.book_new();

  const hojaMovimientos = XLSX.utils.json_to_sheet(filas);
  hojaMovimientos['!cols'] = [
    { wch: 12 },
    { wch: 26 },
    { wch: 10 },
    { wch: 14 },
    { wch: 18 },
    { wch: 24 },
    { wch: 13 },
  ];
  XLSX.utils.book_append_sheet(libro, hojaMovimientos, 'Movimientos');

  // El CSV solo admite una hoja, así que las otras dos se omiten.
  if (formato === 'csv') return libro;

  const resumen = resumenMes(movimientos);
  const hojaResumen = XLSX.utils.aoa_to_sheet([
    [`Resumen — ${nombrePeriodo(periodo).toLowerCase()}`],
    [],
    ['Ingresos (Q)', Number(resumen.ingresos.toFixed(2))],
    ['Gastos (Q)', Number(resumen.gastos.toFixed(2))],
    ['Saldo (Q)', Number(resumen.saldo.toFixed(2))],
    ['Movimientos', filas.length],
  ]);
  hojaResumen['!cols'] = [{ wch: 22 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(libro, hojaResumen, 'Resumen');

  const estado = estadoPresupuestos(movimientos, presupuestos, categorias);
  const hojaPresupuestos = XLSX.utils.aoa_to_sheet([
    ['Categoría', 'Presupuesto (Q)', 'Gastado (Q)', '% usado'],
    ...estado.map((f) => [
      f.categoria.nombre,
      Number(f.presupuestado.toFixed(2)),
      Number(f.gastado.toFixed(2)),
      `${f.pct}%`,
    ]),
  ]);
  hojaPresupuestos['!cols'] = [{ wch: 16 }, { wch: 17 }, { wch: 14 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(libro, hojaPresupuestos, 'Presupuestos');

  return libro;
}

/**
 * Genera el archivo y lo descarga. Devuelve su nombre y su tamaño para poder
 * anotarlo en el historial.
 */
export function descargar(opciones: OpcionesExport): ArchivoExportado {
  const libro = construirLibro(opciones);
  const nombre = nombreArchivo(opciones.periodo, opciones.formato);

  // Se escribe primero a un array para poder medir el archivo; `writeFile` no
  // devuelve nada y el historial quedaría sin el tamaño.
  const datos = XLSX.write(libro, {
    bookType: opciones.formato,
    type: 'array',
  }) as ArrayBuffer;

  const tipoMime =
    opciones.formato === 'xlsx'
      ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : 'text/csv;charset=utf-8';

  const blob = new Blob([datos], { type: tipoMime });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  // Se libera con retraso porque Safari cancela la descarga si la url muere antes.
  setTimeout(() => URL.revokeObjectURL(url), 2000);

  return { nombre, bytes: blob.size };
}
