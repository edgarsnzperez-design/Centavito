import { useLiveQuery } from 'dexie-react-hooks';
import {
  listarCategorias,
  listarCuentas,
  listarExportaciones,
  listarMovimientos,
  listarPresupuestos,
  movimientosDelPeriodo,
  obtenerMovimiento,
  obtenerPerfil,
} from '../datos/repos';
import type { Categoria, Cuenta } from '../datos/tipos';
import { useUsuarioId } from './sesion';

/**
 * Lecturas reactivas: `useLiveQuery` vuelve a ejecutar la consulta sola cada
 * vez que cambia algo en IndexedDB, venga el cambio de esta pantalla, de otra
 * o de la sincronía. Por eso no hace falta ningún gestor de estado global.
 */

export function usePerfil() {
  const userId = useUsuarioId();
  return useLiveQuery(() => obtenerPerfil(userId), [userId]);
}

export function useCategorias(): Categoria[] {
  const userId = useUsuarioId();
  return useLiveQuery(() => listarCategorias(userId), [userId], []);
}

export function useCuentas(): Cuenta[] {
  const userId = useUsuarioId();
  return useLiveQuery(() => listarCuentas(userId), [userId], []);
}

export function useMovimientos() {
  const userId = useUsuarioId();
  return useLiveQuery(() => listarMovimientos(userId), [userId], []);
}

export function useMovimientosDelPeriodo(periodo: string) {
  const userId = useUsuarioId();
  return useLiveQuery(() => movimientosDelPeriodo(userId, periodo), [userId, periodo], []);
}

export function useMovimiento(id: string | undefined) {
  return useLiveQuery(() => (id ? obtenerMovimiento(id) : undefined), [id]);
}

export function usePresupuestos(periodo: string) {
  const userId = useUsuarioId();
  return useLiveQuery(() => listarPresupuestos(userId, periodo), [userId, periodo], []);
}

export function useExportaciones() {
  const userId = useUsuarioId();
  return useLiveQuery(() => listarExportaciones(userId), [userId], []);
}

/** Índice por id, que es como lo consumen casi todas las pantallas. */
export function indexar<T extends { id: string }>(filas: T[]): Map<string, T> {
  return new Map(filas.map((f) => [f.id, f]));
}
