import { useEffect, type ReactNode } from 'react';

/**
 * Hoja a pantalla completa para registrar, editar y los formularios de alta.
 * El diseño las presenta así: cabecera con «Cancelar» a la izquierda, título
 * centrado y la acción a la derecha.
 */
export function HojaModal({
  titulo,
  onCerrar,
  accion,
  children,
  etiquetaCerrar = 'Cancelar',
}: {
  titulo: string;
  onCerrar: () => void;
  accion?: ReactNode;
  children: ReactNode;
  etiquetaCerrar?: string;
}) {
  // Escape cierra la hoja: en escritorio es lo que espera cualquiera.
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [onCerrar]);

  return (
    <div className="pantalla pantalla--suelta hoja" role="dialog" aria-modal="true" aria-label={titulo}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 16,
          gap: 8,
        }}
      >
        <button
          type="button"
          className="limpio"
          onClick={onCerrar}
          style={{
            fontSize: 13.5,
            color: 'var(--color-neutral-600)',
            fontWeight: 600,
            minWidth: 62,
            textAlign: 'left',
          }}
        >
          {etiquetaCerrar}
        </button>

        <span style={{ fontFamily: 'var(--font-heading)', fontSize: 17, textAlign: 'center' }}>
          {titulo}
        </span>

        <div style={{ minWidth: 62, display: 'flex', justifyContent: 'flex-end' }}>{accion}</div>
      </div>

      {children}
    </div>
  );
}
