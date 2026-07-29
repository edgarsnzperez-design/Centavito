import { IconoNube } from '../componentes/Iconos';
import { haceCuanto } from '../dominio/formato';
import { useSincronia } from './useSincronia';

/**
 * Tira de estado de la sincronía, en Ajustes.
 *
 * Muestra siempre algo concreto: cuántos cambios faltan por subir o cuándo fue
 * la última vez que todo cuadró. Un icono de nube sin más no le sirve a nadie
 * que necesite saber si su gasto de ayer llegó al servidor.
 */
export function EstadoSincronia() {
  const { pendientes, ultima, sincronizando, enLinea, error, activa, sincronizarAhora } =
    useSincronia();

  if (!activa) {
    return (
      <div style={caja('var(--color-neutral-200)')}>
        <IconoNube tam={17} className="icono-buscar" />
        <div style={{ flex: 1, fontSize: 12.5, color: 'var(--color-neutral-700)', lineHeight: 1.45 }}>
          <strong>Solo en este dispositivo.</strong> Tus datos no salen de aquí. Configura Supabase
          para tenerlos también en el teléfono.
        </div>
      </div>
    );
  }

  if (!enLinea) {
    return (
      <div style={caja('var(--color-accent-200)')}>
        <IconoNube tam={17} className="icono-export" />
        <div style={{ flex: 1, fontSize: 12.5, color: 'var(--color-accent-900)', lineHeight: 1.45 }}>
          <strong>Sin conexión.</strong>{' '}
          {pendientes > 0
            ? `${pendientes} ${pendientes === 1 ? 'cambio' : 'cambios'} se subirán solos al volver la señal.`
            : 'Puedes seguir registrando; se guarda todo aquí.'}
        </div>
      </div>
    );
  }

  if (error !== null) {
    return (
      <button type="button" className="limpio" onClick={sincronizarAhora} style={caja('var(--color-accent-200)')}>
        <IconoNube tam={17} className="icono-export" />
        <div
          style={{
            flex: 1,
            fontSize: 12.5,
            color: 'var(--color-accent-900)',
            lineHeight: 1.45,
            textAlign: 'left',
          }}
        >
          <strong>No se pudo sincronizar.</strong> {error}. Toca para reintentar.
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      className="limpio"
      onClick={sincronizarAhora}
      style={caja('var(--color-accent-2-200)')}
    >
      <IconoNube tam={17} className="icono-salvia" />
      <div
        style={{
          flex: 1,
          fontSize: 12.5,
          color: 'var(--color-accent-2-900)',
          lineHeight: 1.45,
          textAlign: 'left',
        }}
      >
        {sincronizando ? (
          <strong>Sincronizando…</strong>
        ) : pendientes > 0 ? (
          <>
            <strong>
              {pendientes} {pendientes === 1 ? 'cambio pendiente' : 'cambios pendientes'}
            </strong>{' '}
            · toca para subirlos
          </>
        ) : (
          <>
            <strong>Todo sincronizado</strong> · {haceCuanto(ultima)}
          </>
        )}
      </div>
    </button>
  );
}

function caja(fondo: string) {
  return {
    marginTop: 12,
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    background: fondo,
    borderRadius: 'var(--radius-lg)',
    padding: '13px 16px',
    width: '100%',
  } as const;
}
