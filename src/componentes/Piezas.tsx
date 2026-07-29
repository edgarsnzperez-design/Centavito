import type { CSSProperties, ReactNode } from 'react';
import type { Categoria, Cuenta, Movimiento } from '../datos/tipos';
import { iniciales, q } from '../dominio/formato';

/** Barra de progreso de los presupuestos. */
export function BarraProgreso({
  pct,
  color,
  alto = 9,
  fondo = 'var(--color-neutral-200)',
}: {
  pct: number;
  color: string;
  alto?: number;
  fondo?: string;
}) {
  return (
    <div
      style={{
        height: alto,
        borderRadius: 999,
        background: fondo,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          height: '100%',
          borderRadius: 999,
          width: `${Math.max(0, Math.min(100, pct))}%`,
          background: color,
          transition: 'width .35s ease',
        }}
      />
    </div>
  );
}

/** Avatar circular con las dos iniciales del movimiento. */
export function Avatar({
  texto,
  tinte,
  tinta,
  tam = 38,
}: {
  texto: string;
  tinte: string;
  tinta: string;
  tam?: number;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        width: tam,
        height: tam,
        borderRadius: 999,
        flex: 'none',
        background: tinte,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: tam <= 34 ? 10 : 11,
        fontWeight: 700,
        color: tinta,
      }}
    >
      {texto}
    </div>
  );
}

const TINTE_NEUTRO = 'var(--color-neutral-200)';
const TINTA_NEUTRA = 'var(--color-neutral-700)';

/**
 * Una fila de movimiento. Es el componente que más se repite en la app:
 * aparece en Inicio, en Movimientos y en los resultados de búsqueda.
 */
export function FilaMovimiento({
  movimiento,
  categoria,
  cuenta,
  onClick,
  ultima = false,
}: {
  movimiento: Movimiento;
  categoria: Categoria | undefined;
  cuenta: Cuenta | undefined;
  onClick?: () => void;
  ultima?: boolean;
}) {
  const esIngreso = movimiento.tipo === 'ingreso';
  const meta = [categoria?.nombre, cuenta?.nombre].filter(Boolean).join(' · ');

  const contenido = (
    <>
      <Avatar
        texto={iniciales(movimiento.titulo)}
        tinte={categoria?.tinte ?? TINTE_NEUTRO}
        tinta={categoria?.tinta_icono ?? TINTA_NEUTRA}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 14,
            fontWeight: 600,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {movimiento.titulo}
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--color-neutral-600)' }}>
          {meta || 'Sin categoría'}
        </div>
      </div>
      <div
        style={{
          fontSize: 14.5,
          fontWeight: 700,
          color: esIngreso ? 'var(--color-accent-2-700)' : 'var(--color-accent-800)',
          whiteSpace: 'nowrap',
        }}
      >
        {q(esIngreso ? movimiento.monto : -movimiento.monto, { signo: true })}
      </div>
    </>
  );

  const estilo: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '13px 0',
    borderBottom: ultima ? 0 : '1px solid var(--color-divider)',
    width: '100%',
  };

  if (!onClick) return <div style={estilo}>{contenido}</div>;

  return (
    <button type="button" className="limpio" style={estilo} onClick={onClick}>
      {contenido}
    </button>
  );
}

/** Contenedor blanco redondeado que envuelve las listas. */
export function Tarjeta({
  children,
  padding = '4px 16px',
  style,
}: {
  children: ReactNode;
  padding?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className="lista"
      style={{
        background: 'var(--color-neutral-100)',
        borderRadius: 'var(--radius-lg)',
        padding,
        boxShadow: 'var(--shadow-sm)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Píldora de filtro o de categoría. */
export function Pildora({
  texto,
  activa,
  color,
  onClick,
}: {
  texto: string;
  activa: boolean;
  /** Si se pasa, la píldora activa usa este color en vez del acento. */
  color?: string;
  onClick?: () => void;
}) {
  const fondo = activa ? (color ?? 'var(--color-accent)') : 'var(--color-neutral-100)';
  return (
    <button
      type="button"
      className="limpio"
      onClick={onClick}
      aria-pressed={activa}
      style={{
        borderRadius: 999,
        padding: '8px 14px',
        fontSize: 12.5,
        fontWeight: 600,
        background: fondo,
        color: activa ? 'var(--color-bg)' : 'var(--color-text)',
        border: `1px solid ${activa ? fondo : 'var(--color-divider)'}`,
      }}
    >
      {texto}
    </button>
  );
}

/** Botón principal ancho, como el «Guardar» del diseño. */
export function BotonGrande({
  children,
  onClick,
  tipo = 'primario',
  type = 'button',
  deshabilitado = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  tipo?: 'primario' | 'secundario';
  type?: 'button' | 'submit';
  deshabilitado?: boolean;
}) {
  const primario = tipo === 'primario';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={deshabilitado}
      className="limpio"
      style={{
        flex: 1,
        width: '100%',
        textAlign: 'center',
        borderRadius: 999,
        padding: '15px 0',
        fontFamily: 'var(--font-heading)',
        fontSize: 15,
        background: primario ? 'var(--color-accent)' : 'transparent',
        color: primario ? 'var(--color-bg)' : 'var(--color-text)',
        border: primario ? 'none' : '1px solid var(--color-divider)',
        boxShadow: primario ? 'var(--shadow-md)' : 'none',
        opacity: deshabilitado ? 0.45 : 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
      }}
    >
      {children}
    </button>
  );
}

/** Estado vacío: qué se ve cuando todavía no hay nada registrado. */
export function EstadoVacio({
  titulo,
  detalle,
  accion,
}: {
  titulo: string;
  detalle: string;
  accion?: ReactNode;
}) {
  return (
    <div
      style={{
        border: '1px dashed var(--color-neutral-400)',
        borderRadius: 'var(--radius-lg)',
        padding: '30px 24px',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <div style={{ fontFamily: 'var(--font-heading)', fontSize: 17 }}>{titulo}</div>
      <div
        style={{
          fontSize: 13,
          color: 'var(--color-neutral-700)',
          lineHeight: 1.5,
          maxWidth: 280,
        }}
      >
        {detalle}
      </div>
      {accion ? <div style={{ marginTop: 6 }}>{accion}</div> : null}
    </div>
  );
}

/** Fila de ajustes con etiqueta a la izquierda y valor a la derecha. */
export function FilaAjuste({
  etiqueta,
  valor,
  onClick,
  ultima = false,
  children,
}: {
  etiqueta: string;
  valor?: ReactNode;
  onClick?: () => void;
  ultima?: boolean;
  children?: ReactNode;
}) {
  const estilo: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    padding: '15px 0',
    borderBottom: ultima ? 0 : '1px solid var(--color-divider)',
    fontSize: 14,
    width: '100%',
    gap: 8,
  };

  const cuerpo = (
    <>
      <span style={{ flex: 1, fontWeight: 600, textAlign: 'left' }}>{etiqueta}</span>
      {valor !== undefined ? (
        <span style={{ color: 'var(--color-neutral-600)' }}>{valor}</span>
      ) : null}
      {children}
    </>
  );

  if (!onClick) return <div style={estilo}>{cuerpo}</div>;
  return (
    <button type="button" className="limpio" style={estilo} onClick={onClick}>
      {cuerpo}
    </button>
  );
}

/** Interruptor del diseño (Exportar y Ajustes). */
export function Interruptor({
  activo,
  onChange,
  etiqueta,
  ancho = 50,
}: {
  activo: boolean;
  onChange: (valor: boolean) => void;
  etiqueta: string;
  ancho?: number;
}) {
  const alto = Math.round(ancho * 0.58);
  const bola = alto - 6;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      className="limpio"
      onClick={() => onChange(!activo)}
      style={{
        width: ancho,
        height: alto,
        borderRadius: 999,
        background: activo ? 'var(--color-accent-2-600)' : 'var(--color-neutral-400)',
        display: 'flex',
        alignItems: 'center',
        padding: 3,
        boxSizing: 'border-box',
        justifyContent: activo ? 'flex-end' : 'flex-start',
        transition: 'background .2s ease',
        flex: 'none',
      }}
    >
      <div style={{ width: bola, height: bola, borderRadius: 999, background: '#fff' }} />
    </button>
  );
}
