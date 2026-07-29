import { useState } from 'react';
import { Dona } from '../componentes/Dona';
import { IconoChevronAbajo } from '../componentes/Iconos';
import { EstadoVacio } from '../componentes/Piezas';
import {
  comparativaGasto,
  delPeriodo,
  gastoPorCategoria,
  gastoPorSemana,
  observacionDelMes,
  resumenMes,
} from '../dominio/calculos';
import {
  nombreMes,
  nombrePeriodo,
  periodoActual,
  periodoAnterior,
  periodoSiguiente,
} from '../dominio/fechas';
import { qRedondo, variacion } from '../dominio/formato';
import { useCategorias, useMovimientosDelPeriodo } from '../estado/datos';

export function Reportes() {
  const [periodo, setPeriodo] = useState(periodoActual());
  const categorias = useCategorias();

  const movimientos = useMovimientosDelPeriodo(periodo);
  const anteriores = useMovimientosDelPeriodo(periodoAnterior(periodo));

  const delMes = delPeriodo(movimientos, periodo);
  const resumen = resumenMes(delMes);
  const porciones = gastoPorCategoria(delMes, categorias, 5);
  const semanas = gastoPorSemana(delMes, periodo);
  const comparativa = comparativaGasto(delMes, delPeriodo(anteriores, periodoAnterior(periodo)));
  const observacion = observacionDelMes(porciones, resumen);

  const esMesActual = periodo === periodoActual();

  return (
    <div className="pantalla">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div className="pantalla__titulo">Reportes</div>

        {/* Selector de mes: el diseño lo dibuja como una píldora con chevron. */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            background: 'var(--color-neutral-200)',
            borderRadius: 999,
            padding: '4px 6px',
            flex: 'none',
          }}
        >
          <button
            type="button"
            className="limpio"
            onClick={() => setPeriodo(periodoAnterior(periodo))}
            aria-label="Mes anterior"
            style={{ padding: '4px 6px', transform: 'rotate(90deg)', display: 'flex' }}
          >
            <IconoChevronAbajo tam={12} className="icono-mes" />
          </button>
          <span style={{ fontSize: 12.5, fontWeight: 600, minWidth: 84, textAlign: 'center' }}>
            {nombrePeriodo(periodo)}
          </span>
          <button
            type="button"
            className="limpio"
            onClick={() => setPeriodo(periodoSiguiente(periodo))}
            aria-label="Mes siguiente"
            disabled={esMesActual}
            style={{
              padding: '4px 6px',
              transform: 'rotate(-90deg)',
              display: 'flex',
              opacity: esMesActual ? 0.3 : 1,
            }}
          >
            <IconoChevronAbajo tam={12} className="icono-mes" />
          </button>
        </div>
      </div>

      {resumen.gastos === 0 ? (
        <div style={{ marginTop: 26 }}>
          <EstadoVacio
            titulo={`Sin gastos en ${nombreMes(periodo)}`}
            detalle="Cuando registres movimientos, aquí verás en qué se te fue el mes y cómo cambió respecto al anterior."
          />
        </div>
      ) : (
        <>
          {/* ── Dona y reparto ─────────────────────────────────────── */}
          <div
            style={{
              marginTop: 18,
              background: 'var(--color-neutral-100)',
              borderRadius: 'var(--radius-lg)',
              padding: '20px 18px',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Dona porciones={porciones} tam={198} hueco={132}>
                <div className="rotulo" style={{ fontSize: 11 }}>
                  Gastos
                </div>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: 24, marginTop: 3 }}>
                  {qRedondo(resumen.gastos)}
                </div>
                {!comparativa.sinReferencia ? (
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      marginTop: 3,
                      color:
                        comparativa.porcentaje <= 0
                          ? 'var(--color-accent-2-700)'
                          : 'var(--color-accent-700)',
                    }}
                  >
                    {variacion(comparativa.porcentaje)} vs {nombreMes(periodoAnterior(periodo))}
                  </div>
                ) : null}
              </Dona>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 11, marginTop: 20 }}>
              {porciones.map((p) => (
                <div
                  key={p.id}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5 }}
                >
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: 999,
                      background: p.color,
                      flex: 'none',
                    }}
                  />
                  <span
                    style={{
                      flex: 1,
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {p.nombre}
                  </span>
                  <span style={{ color: 'var(--color-neutral-700)' }}>{qRedondo(p.monto)}</span>
                  <span style={{ width: 42, textAlign: 'right', fontWeight: 700 }}>{p.pct}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Gasto por semana ───────────────────────────────────── */}
          <div
            style={{
              marginTop: 16,
              background: 'var(--color-neutral-100)',
              borderRadius: 'var(--radius-lg)',
              padding: 18,
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: 16, marginBottom: 16 }}>
              Gasto por semana
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, height: 132 }}>
              {semanas.map((s) => (
                <div
                  key={s.nombre}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                    height: '100%',
                    justifyContent: 'flex-end',
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-neutral-700)' }}>
                    {qRedondo(s.monto)}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      borderRadius: '14px 14px 8px 8px',
                      height: `${s.altura}%`,
                      minHeight: s.monto > 0 ? 6 : 0,
                      background: s.color,
                      transition: 'height .35s ease',
                    }}
                  />
                  <span style={{ fontSize: 11, color: 'var(--color-neutral-600)' }}>{s.nombre}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Observación ────────────────────────────────────────── */}
          {observacion ? (
            <div
              style={{
                marginTop: 16,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                background: 'var(--color-accent-200)',
                borderRadius: 'var(--radius-lg)',
                padding: 17,
              }}
            >
              <div
                style={{
                  flex: 1,
                  fontSize: 13,
                  color: 'var(--color-accent-900)',
                  lineHeight: 1.45,
                }}
              >
                {observacion.texto}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
