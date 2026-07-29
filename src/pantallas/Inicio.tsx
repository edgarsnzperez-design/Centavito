import { Link, useNavigate } from 'react-router-dom';
import { Dona } from '../componentes/Dona';
import { BarraProgreso, EstadoVacio, FilaMovimiento, Tarjeta } from '../componentes/Piezas';
import {
  delPeriodo,
  estadoPresupuestos,
  gastoPorCategoria,
  resumenMes,
} from '../dominio/calculos';
import { nombrePeriodo, periodoActual } from '../dominio/fechas';
import { q, qRedondo } from '../dominio/formato';
import {
  indexar,
  useCategorias,
  useCuentas,
  useMovimientosDelPeriodo,
  usePerfil,
  usePresupuestos,
} from '../estado/datos';

/** Separa «Q5,954.10» en «Q5,954» y «.10» — el diseño pinta los centavos más pequeños. */
function partirMonto(monto: number): [string, string] {
  const texto = q(monto);
  const corte = texto.lastIndexOf('.');
  if (corte === -1) return [texto, ''];
  return [texto.slice(0, corte), texto.slice(corte)];
}

export function Inicio() {
  const navegar = useNavigate();
  const periodo = periodoActual();

  const perfil = usePerfil();
  const categorias = useCategorias();
  const cuentas = useCuentas();
  const movimientos = useMovimientosDelPeriodo(periodo);
  const presupuestos = usePresupuestos(periodo);

  const delMes = delPeriodo(movimientos, periodo);
  const resumen = resumenMes(delMes);
  const porciones = gastoPorCategoria(delMes, categorias, 4);
  const filasPresupuesto = estadoPresupuestos(delMes, presupuestos, categorias).slice(0, 3);
  const ultimos = movimientos.slice(0, 4);

  const porCategoria = indexar(categorias);
  const porCuenta = indexar(cuentas);

  const [enteros, centavos] = partirMonto(resumen.saldo);
  const dominante = porciones[0];
  const nombre = perfil?.nombre ?? 'Tú';

  return (
    <div className="pantalla">
      {/* ── Encabezado ─────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 22,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 12,
              letterSpacing: '.08em',
              textTransform: 'uppercase',
              color: 'var(--color-neutral-600)',
              fontWeight: 600,
            }}
          >
            {nombrePeriodo(periodo)}
          </div>
          <div
            style={{
              fontFamily: 'var(--font-heading)',
              fontSize: 27,
              lineHeight: 1.1,
              marginTop: 4,
            }}
          >
            Hola, {nombre}
          </div>
        </div>
        <Link
          to="/ajustes"
          aria-label="Ajustes"
          style={{
            width: 44,
            height: 44,
            borderRadius: 999,
            background: 'var(--color-accent-200)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--font-heading)',
            fontSize: 17,
            color: 'var(--color-accent-800)',
            textDecoration: 'none',
            flex: 'none',
          }}
        >
          {nombre.charAt(0).toUpperCase()}
        </Link>
      </div>

      {/* ── Saldo del mes ──────────────────────────────────────────── */}
      <div
        style={{
          background: 'var(--color-accent-900)',
          borderRadius: 'var(--radius-lg)',
          padding: '22px 22px 20px',
          color: 'var(--color-bg)',
          boxShadow: 'var(--shadow-md)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            right: -38,
            top: -38,
            width: 150,
            height: 150,
            borderRadius: 999,
            background: 'rgba(255,255,255,.06)',
          }}
        />
        <div style={{ fontSize: 12.5, opacity: 0.75, position: 'relative' }}>Te queda este mes</div>
        <div
          style={{
            fontFamily: 'var(--font-heading)',
            fontSize: 44,
            lineHeight: 1.05,
            marginTop: 6,
            position: 'relative',
          }}
        >
          {enteros}
          <span style={{ fontSize: 24, opacity: 0.7 }}>{centavos}</span>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 18, position: 'relative' }}>
          <div
            style={{
              flex: 1,
              background: 'rgba(255,255,255,.1)',
              borderRadius: 'var(--radius-md)',
              padding: '11px 13px',
            }}
          >
            <div style={{ fontSize: 11, opacity: 0.7 }}>Ingresos</div>
            <div
              style={{
                fontSize: 16,
                fontWeight: 700,
                color: 'var(--color-accent-2-300)',
                marginTop: 2,
              }}
            >
              {q(resumen.ingresos)}
            </div>
          </div>
          <div
            style={{
              flex: 1,
              background: 'rgba(255,255,255,.1)',
              borderRadius: 'var(--radius-md)',
              padding: '11px 13px',
            }}
          >
            <div style={{ fontSize: 11, opacity: 0.7 }}>Gastos</div>
            <div
              style={{
                fontSize: 16,
                fontWeight: 700,
                color: 'var(--color-accent-300)',
                marginTop: 2,
              }}
            >
              {q(resumen.gastos)}
            </div>
          </div>
        </div>
      </div>

      {/* ── En qué se fue ──────────────────────────────────────────── */}
      {resumen.gastos > 0 ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            background: 'var(--color-neutral-100)',
            borderRadius: 'var(--radius-lg)',
            padding: 18,
            marginTop: 14,
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <Dona porciones={porciones} tam={112} hueco={70}>
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: 17, lineHeight: 1 }}>
              {dominante?.pct ?? 0}%
            </div>
            <div style={{ fontSize: 9.5, color: 'var(--color-neutral-600)' }}>
              {(dominante?.nombre ?? '').toLowerCase()}
            </div>
          </Dona>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 9, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: 15, marginBottom: 1 }}>
              En qué se fue
            </div>
            {porciones.map((p) => (
              <div
                key={p.id}
                style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 999,
                    background: p.color,
                    flex: 'none',
                  }}
                />
                <span
                  style={{
                    flex: 1,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {p.nombre}
                </span>
                <span style={{ fontWeight: 600, color: 'var(--color-neutral-700)' }}>{p.pct}%</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* ── Presupuestos ───────────────────────────────────────────── */}
      {filasPresupuesto.length > 0 ? (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              margin: '22px 2px 12px',
            }}
          >
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: 17 }}>Presupuestos</div>
            <Link
              to="/presupuestos"
              style={{
                fontSize: 12.5,
                color: 'var(--color-accent-700)',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                flex: 'none',
                textDecoration: 'none',
              }}
            >
              Ver todos
            </Link>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 13,
              background: 'var(--color-neutral-100)',
              borderRadius: 'var(--radius-lg)',
              padding: '17px 18px',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            {filasPresupuesto.map((f) => (
              <div
                key={f.categoria.id}
                style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>{f.categoria.nombre}</span>
                  <span style={{ color: 'var(--color-neutral-600)' }}>
                    {qRedondo(f.gastado)} de {qRedondo(f.presupuestado)}
                  </span>
                </div>
                <BarraProgreso pct={f.pctBarra} color={f.categoria.color} />
              </div>
            ))}
          </div>
        </>
      ) : null}

      {/* ── Últimos movimientos ────────────────────────────────────── */}
      <div
        style={{
          fontFamily: 'var(--font-heading)',
          fontSize: 17,
          margin: '24px 2px 12px',
        }}
      >
        Últimos movimientos
      </div>

      {ultimos.length === 0 ? (
        <EstadoVacio
          titulo="Todavía no hay nada"
          detalle={`Registra tu primer movimiento de ${nombrePeriodo(periodo).toLowerCase()} con el botón naranja de abajo.`}
        />
      ) : (
        <Tarjeta padding="6px 16px">
          {ultimos.map((m, i) => (
            <FilaMovimiento
              key={m.id}
              movimiento={m}
              categoria={m.categoria_id ? porCategoria.get(m.categoria_id) : undefined}
              cuenta={m.cuenta_id ? porCuenta.get(m.cuenta_id) : undefined}
              onClick={() => navegar(`/movimiento/${m.id}`)}
              ultima={i === ultimos.length - 1}
            />
          ))}
        </Tarjeta>
      )}

      {movimientos.length > ultimos.length ? (
        <div style={{ textAlign: 'center', marginTop: 14 }}>
          <Link
            to="/movimientos"
            style={{
              fontSize: 13,
              color: 'var(--color-accent-700)',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Ver los {movimientos.length} del mes
          </Link>
        </div>
      ) : null}
    </div>
  );
}
