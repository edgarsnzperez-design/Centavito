import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconoMas } from '../componentes/Iconos';
import { BarraProgreso, BotonGrande, EstadoVacio } from '../componentes/Piezas';
import { copiarPresupuestos, fijarPresupuesto } from '../datos/repos';
import {
  delPeriodo,
  estadoPresupuestos,
  totalPresupuestos,
  type EstadoBadge,
} from '../dominio/calculos';
import { nombrePeriodo, periodoActual, periodoAnterior } from '../dominio/fechas';
import { qRedondo } from '../dominio/formato';
import { useCategorias, useMovimientosDelPeriodo, usePresupuestos } from '../estado/datos';
import { useUsuarioId } from '../estado/sesion';

/** Cada estado tiene su par de colores, siguiendo los badges del diseño. */
const COLOR_BADGE: Record<EstadoBadge, { fondo: string; tinta: string }> = {
  Holgado: { fondo: 'var(--color-neutral-200)', tinta: 'var(--color-neutral-700)' },
  'Al día': { fondo: 'var(--color-accent-2-200)', tinta: 'var(--color-accent-2-800)' },
  Ojo: { fondo: 'var(--color-accent-200)', tinta: 'var(--color-accent-800)' },
  Casi: { fondo: 'var(--color-accent-200)', tinta: 'var(--color-accent-800)' },
  Pasado: { fondo: 'var(--color-accent-300)', tinta: 'var(--color-accent-900)' },
};

export function Presupuestos() {
  const navegar = useNavigate();
  const userId = useUsuarioId();
  const periodo = periodoActual();

  const categorias = useCategorias();
  const presupuestos = usePresupuestos(periodo);
  const movimientos = useMovimientosDelPeriodo(periodo);

  const [editando, setEditando] = useState<string | null>(null);
  const [borrador, setBorrador] = useState('');

  const delMes = delPeriodo(movimientos, periodo);
  const filas = estadoPresupuestos(delMes, presupuestos, categorias);
  const total = totalPresupuestos(filas);

  const sinPresupuesto = categorias.filter(
    (c) => c.tipo === 'gasto' && !filas.some((f) => f.categoria.id === c.id),
  );

  const abrirEdicion = (categoriaId: string, montoActual: number) => {
    setEditando(categoriaId);
    setBorrador(montoActual > 0 ? String(montoActual) : '');
  };

  const guardar = async () => {
    if (editando === null) return;
    const monto = Number(borrador.replace(/[^\d.]/g, ''));
    await fijarPresupuesto(userId, editando, periodo, Number.isFinite(monto) ? monto : 0);
    setEditando(null);
    setBorrador('');
  };

  // Si el mes pasado no tenía presupuestos no pasa nada: la lista sigue vacía
  // y la pantalla ya lo está diciendo.
  const copiarDelMesPasado = () =>
    copiarPresupuestos(userId, periodoAnterior(periodo), periodo);

  return (
    <div className="pantalla">
      <div className="pantalla__titulo">Presupuestos</div>
      <div
        style={{
          fontSize: 13,
          color: 'var(--color-neutral-700)',
          marginTop: 6,
          lineHeight: 1.5,
        }}
      >
        {filas.length === 0 ? (
          <>Todavía no has puesto un límite a ninguna categoría de {nombrePeriodo(periodo).toLowerCase()}.</>
        ) : (
          <>
            Llevas <strong>{qRedondo(total.gastado)}</strong> de{' '}
            <strong>{qRedondo(total.presupuestado)}</strong> presupuestados en{' '}
            {nombrePeriodo(periodo).split(' ')[0]?.toLowerCase()}.
          </>
        )}
      </div>

      {/* ── Total del mes ──────────────────────────────────────────── */}
      {filas.length > 0 ? (
        <div
          style={{
            marginTop: 18,
            background:
              total.pct >= 100 ? 'var(--color-accent-200)' : 'var(--color-accent-2-200)',
            borderRadius: 'var(--radius-lg)',
            padding: 18,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12.5,
              color:
                total.pct >= 100 ? 'var(--color-accent-800)' : 'var(--color-accent-2-800)',
              fontWeight: 600,
              marginBottom: 9,
            }}
          >
            <span>Total del mes</span>
            <span>{total.pct}%</span>
          </div>
          <BarraProgreso
            pct={total.pctBarra}
            alto={12}
            fondo="rgba(255,255,255,.6)"
            color={
              total.pct >= 100 ? 'var(--color-accent-600)' : 'var(--color-accent-2-600)'
            }
          />
        </div>
      ) : null}

      {/* ── Detalle por categoría ──────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 18 }}>
        {filas.map((f) => {
          const colores = COLOR_BADGE[f.badge];
          return (
            <button
              key={f.categoria.id}
              type="button"
              className="limpio"
              onClick={() => abrirEdicion(f.categoria.id, f.presupuestado)}
              style={{
                background: 'var(--color-neutral-100)',
                borderRadius: 'var(--radius-lg)',
                padding: '16px 17px',
                boxShadow: 'var(--shadow-sm)',
                width: '100%',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 11 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 999,
                    flex: 'none',
                    background: f.categoria.tinte,
                  }}
                />
                <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 700 }}>{f.categoria.nombre}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-neutral-600)' }}>
                    {qRedondo(f.gastado)} de {qRedondo(f.presupuestado)}
                  </div>
                </div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    borderRadius: 999,
                    padding: '5px 11px',
                    background: colores.fondo,
                    color: colores.tinta,
                    flex: 'none',
                  }}
                >
                  {f.badge}
                </div>
              </div>
              <BarraProgreso pct={f.pctBarra} alto={10} color={f.categoria.color} />
            </button>
          );
        })}
      </div>

      {filas.length === 0 ? (
        <div style={{ marginTop: 18 }}>
          <EstadoVacio
            titulo="Ponle un techo a tus gastos"
            detalle="Elige una categoría abajo y dile cuánto quieres gastar este mes. La app te avisa cuando te acerques."
            accion={
              <BotonGrande tipo="secundario" onClick={() => void copiarDelMesPasado()}>
                Copiar los del mes pasado
              </BotonGrande>
            }
          />
        </div>
      ) : null}

      {/* ── Categorías sin presupuesto ─────────────────────────────── */}
      {sinPresupuesto.length > 0 ? (
        <>
          <div className="rotulo" style={{ margin: '24px 2px 10px' }}>
            Sin presupuesto
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {sinPresupuesto.map((c) => (
              <button
                key={c.id}
                type="button"
                className="limpio"
                onClick={() => abrirEdicion(c.id, 0)}
                style={{
                  borderRadius: 999,
                  padding: '9px 15px',
                  fontSize: 13,
                  fontWeight: 600,
                  background: 'var(--color-neutral-100)',
                  border: '1px solid var(--color-divider)',
                }}
              >
                {c.nombre}
              </button>
            ))}
          </div>
        </>
      ) : null}

      {/* ── Crear categoría ────────────────────────────────────────── */}
      <button
        type="button"
        className="limpio"
        onClick={() => navegar('/categorias/nueva')}
        style={{
          marginTop: 16,
          width: '100%',
          border: '1px dashed var(--color-neutral-400)',
          borderRadius: 'var(--radius-lg)',
          padding: 17,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          color: 'var(--color-neutral-700)',
        }}
      >
        <IconoMas tam={20} className="icono-buscar" />
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>Crear una categoría nueva</span>
      </button>

      {/* ── Hoja de edición del monto ──────────────────────────────── */}
      {editando !== null ? (
        <div
          className="dialog-backdrop"
          style={{ zIndex: 40 }}
          onClick={() => setEditando(null)}
          role="presentation"
        >
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Editar presupuesto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dialog-title">
              {categorias.find((c) => c.id === editando)?.nombre ?? 'Presupuesto'}
            </div>
            <div className="dialog-body">
              ¿Cuánto quieres gastar como máximo este mes? Déjalo en cero para quitar el límite.
            </div>
            <input
              className="campo"
              inputMode="decimal"
              value={borrador}
              autoFocus
              onChange={(e) => setBorrador(e.target.value)}
              placeholder="1800"
              aria-label="Monto del presupuesto en quetzales"
            />
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <BotonGrande tipo="secundario" onClick={() => setEditando(null)}>
                Cancelar
              </BotonGrande>
              <BotonGrande onClick={() => void guardar()}>Guardar</BotonGrande>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
