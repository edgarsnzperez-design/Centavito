import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase es opcional.
 *
 * Sin las variables de entorno la app arranca igual y funciona entera contra
 * IndexedDB: es «modo local». En cuanto se configuran las dos claves aparece
 * la pantalla de entrar y se activa la sincronía. Así se puede usar y probar
 * la app antes de montar el backend.
 */

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const clave = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const hayNube = Boolean(url && clave);

export const supabase: SupabaseClient | null = hayNube
  ? createClient(url as string, clave as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // La app no usa enlaces mágicos, así que no hay nada que leer de la URL.
        detectSessionInUrl: false,
      },
    })
  : null;
