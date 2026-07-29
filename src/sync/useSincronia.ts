import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { hayNube } from '../supabase/cliente';
import { useSesion } from '../estado/sesion';
import { contarPendientes, sincronizar, ultimaSincronia } from './sincronizar';

/**
 * Dispara la sincronía y expone su estado.
 *
 * Se sincroniza al arrancar, al recuperar la conexión, al volver la app a
 * primer plano y cada minuto. Son los cuatro momentos en que de verdad puede
 * haber algo nuevo; sondear más a menudo solo gastaría batería.
 */

const CADA = 60_000;

export interface EstadoSync {
  pendientes: number;
  ultima: string | null;
  sincronizando: boolean;
  enLinea: boolean;
  error: string | null;
  activa: boolean;
  sincronizarAhora: () => void;
}

export function useSincronia(): EstadoSync {
  const { userId } = useSesion();
  const [sincronizando, setSincronizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enLinea, setEnLinea] = useState(() => navigator.onLine);
  const [sello, setSello] = useState(0);

  const pendientes = useLiveQuery(() => contarPendientes(), [sello], 0);
  const ultima = useLiveQuery(() => ultimaSincronia(), [sello], null);

  const correr = useCallback(async () => {
    if (!hayNube || userId === null || !navigator.onLine) return;
    setSincronizando(true);
    try {
      const resultado = await sincronizar(userId);
      setError(resultado.error);
    } finally {
      setSincronizando(false);
      setSello((n) => n + 1);
    }
  }, [userId]);

  useEffect(() => {
    if (!hayNube || userId === null) return;

    void correr();

    const alConectar = () => {
      setEnLinea(true);
      void correr();
    };
    const alDesconectar = () => setEnLinea(false);
    const alVolver = () => {
      if (document.visibilityState === 'visible') void correr();
    };

    window.addEventListener('online', alConectar);
    window.addEventListener('offline', alDesconectar);
    document.addEventListener('visibilitychange', alVolver);
    const reloj = window.setInterval(() => void correr(), CADA);

    return () => {
      window.removeEventListener('online', alConectar);
      window.removeEventListener('offline', alDesconectar);
      document.removeEventListener('visibilitychange', alVolver);
      window.clearInterval(reloj);
    };
  }, [correr, userId]);

  return {
    pendientes: pendientes ?? 0,
    ultima: ultima ?? null,
    sincronizando,
    enLinea,
    error,
    activa: hayNube,
    sincronizarAhora: () => void correr(),
  };
}
