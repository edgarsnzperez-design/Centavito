/**
 * Llaves para el Atajo de iPhone.
 *
 * El token se genera aquí, en el navegador, y de él solo sale hacia el
 * servidor su SHA-256. Así el secreto en claro no viaja nunca ni queda
 * guardado en ningún sitio: se enseña una vez, se pega en el Atajo y se
 * olvida. Si se pierde, no hay recuperación posible — se revoca esa llave y
 * se genera otra, que para un secreto es la única respuesta correcta.
 *
 * Estas operaciones van directas contra Supabase con la sesión del usuario,
 * no contra IndexedDB: las protegen las políticas RLS de la tabla. Quedan
 * fuera de la sincronía a propósito (ver 0002_atajos.sql).
 */

import { supabase } from '../supabase/cliente';

export interface LlaveAtajo {
  id: string;
  nombre: string;
  creado_en: string;
  ultimo_uso_en: string | null;
  revocado_en: string | null;
}

/** El token recién creado. Es la única vez que existe en claro. */
export interface LlaveNueva {
  llave: LlaveAtajo;
  token: string;
}

const CAMPOS = 'id, nombre, creado_en, ultimo_uso_en, revocado_en';

function exigirNube() {
  if (!supabase) {
    throw new Error(
      'Los atajos necesitan la nube configurada. En modo local no hay servidor al que mandar nada.',
    );
  }
  return supabase;
}

/**
 * 32 bytes de aleatoriedad criptográfica en base64url: 256 bits, sin
 * caracteres que se rompan al viajar en una URL o al pegarlos en Atajos.
 */
function generarToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);

  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);

  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** SHA-256 en hexadecimal minúscula, igual que lo calcula la función del API. */
async function hashear(token: string): Promise<string> {
  const datos = new TextEncoder().encode(token);
  const resumen = await crypto.subtle.digest('SHA-256', datos);
  return Array.from(new Uint8Array(resumen))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function crearLlave(userId: string, nombre: string): Promise<LlaveNueva> {
  const cliente = exigirNube();

  const token = generarToken();
  const hash = await hashear(token);

  const { data, error } = await cliente
    .from('llaves_atajo')
    .insert({
      id: crypto.randomUUID(),
      user_id: userId,
      nombre: nombre.trim() || 'Atajo de iPhone',
      hash,
    })
    .select(CAMPOS)
    .single<LlaveAtajo>();

  if (error) throw new Error(error.message);
  return { llave: data, token };
}

export async function listarLlaves(userId: string): Promise<LlaveAtajo[]> {
  const cliente = exigirNube();

  const { data, error } = await cliente
    .from('llaves_atajo')
    .select(CAMPOS)
    .eq('user_id', userId)
    .is('revocado_en', null)
    .order('creado_en', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as LlaveAtajo[];
}

/**
 * Revocar es un borrado suave: la fila se queda con `revocado_en` puesto.
 * Borrarla del todo dejaría el hash libre para reutilizarse y, sobre todo,
 * haría imposible saber después si una llave llegó a usarse.
 */
export async function revocarLlave(id: string): Promise<void> {
  const cliente = exigirNube();

  const { error } = await cliente
    .from('llaves_atajo')
    .update({ revocado_en: new Date().toISOString() })
    .eq('id', id);

  if (error) throw new Error(error.message);
}
