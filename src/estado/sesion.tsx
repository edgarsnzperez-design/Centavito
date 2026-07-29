import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { hayNube, supabase } from '../supabase/cliente';
import { crearPerfil, obtenerPerfil } from '../datos/repos';
import { sembrarCuentaNueva } from '../datos/semilla';
import { vaciarBase } from '../datos/db';

/**
 * Quién está usando la app.
 *
 * Hay dos modos. Con Supabase configurado, la identidad viene de su sesión.
 * Sin configurar, se genera un identificador propio del dispositivo y todo
 * queda en local — útil para probar la app antes de montar el backend.
 */

const CLAVE_LOCAL = 'centavo.usuario-local';

interface Sesion {
  userId: string | null;
  correo: string | null;
  /** true mientras se resuelve la sesión inicial; evita parpadeos al arrancar. */
  cargando: boolean;
  /** true si la identidad es solo de este dispositivo (sin Supabase). */
  esLocal: boolean;
  cerrarSesion: () => Promise<void>;
}

const Contexto = createContext<Sesion | null>(null);

function usuarioLocal(): string {
  const guardado = localStorage.getItem(CLAVE_LOCAL);
  if (guardado) return guardado;
  const nuevo = crypto.randomUUID();
  localStorage.setItem(CLAVE_LOCAL, nuevo);
  return nuevo;
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [correo, setCorreo] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vivo = true;

    if (!hayNube || !supabase) {
      const id = usuarioLocal();
      void prepararCuenta(id, '').then(() => {
        if (!vivo) return;
        setUserId(id);
        setCargando(false);
      });
      return () => {
        vivo = false;
      };
    }

    void supabase.auth.getSession().then(({ data }) => {
      if (!vivo) return;
      const usuario = data.session?.user ?? null;
      setUserId(usuario?.id ?? null);
      setCorreo(usuario?.email ?? null);
      setCargando(false);
    });

    const { data: suscripcion } = supabase.auth.onAuthStateChange((_evento, sesion) => {
      const usuario = sesion?.user ?? null;
      setUserId(usuario?.id ?? null);
      setCorreo(usuario?.email ?? null);
      setCargando(false);
    });

    return () => {
      vivo = false;
      suscripcion.subscription.unsubscribe();
    };
  }, []);

  // Cada vez que hay un usuario identificado, se asegura que tenga perfil y
  // categorías. Es idempotente, así que correrlo de más no cuesta nada.
  useEffect(() => {
    if (userId === null) return;
    void prepararCuenta(userId, correo ?? '');
  }, [userId, correo]);

  const cerrarSesion = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    // Se limpia lo local para que el siguiente que entre en este dispositivo
    // no vea los datos del anterior.
    await vaciarBase();
    setUserId(null);
    setCorreo(null);
  }, []);

  const valor = useMemo<Sesion>(
    () => ({ userId, correo, cargando, esLocal: !hayNube, cerrarSesion }),
    [userId, correo, cargando, cerrarSesion],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

async function prepararCuenta(userId: string, correo: string): Promise<void> {
  const perfil = await obtenerPerfil(userId);
  if (!perfil) {
    const nombre = correo.split('@')[0] ?? 'Tú';
    await crearPerfil({
      id: userId,
      nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1),
      correo,
    });
  }
  await sembrarCuentaNueva(userId);
}

export function useSesion(): Sesion {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSesion se usó fuera de ProveedorSesion');
  return valor;
}

/**
 * Atajo para las pantallas, que solo se montan cuando ya hay usuario. Evita
 * tener que comprobar el null en cada una.
 */
export function useUsuarioId(): string {
  const { userId } = useSesion();
  if (userId === null) throw new Error('Pantalla montada sin usuario');
  return userId;
}
