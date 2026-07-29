import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { HojaModal } from '../componentes/HojaModal';
import { BotonGrande } from '../componentes/Piezas';
import { montoEnPantalla, Teclado, useMonto } from '../componentes/Teclado';
import { actualizarMovimiento, borrarMovimiento, crearMovimiento } from '../datos/repos';
import type { TipoMovimiento } from '../datos/tipos';
import { fechaCompleta, hoy } from '../dominio/fechas';
import { q } from '../dominio/formato';
import { useCategorias, useCuentas, useMovimiento } from '../estado/datos';
import { useUsuarioId } from '../estado/sesion';

/**
 * Registrar y editar un movimiento. Es la misma hoja del diseño (1d) con dos
 * añadidos inevitables: el teclado numérico y, en modo edición, el borrado.
 */
export function NuevoMovimiento() {
  const { id } = useParams<{ id: string }>();
  const editando = id !== undefined;

  const navegar = useNavigate();
  const userId = useUsuarioId();
  const categorias = useCategorias();
  const cuentas = useCuentas();
  const existente = useMovimiento(id);

  const [tipo, setTipo] = useState<TipoMovimiento>('gasto');
  const [titulo, setTitulo] = useState('');
  const [nota, setNota] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [cuentaId, setCuentaId] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [cargado, setCargado] = useState(false);

  const monto = useMonto();

  // Al editar, se rellena el formulario una sola vez con lo que había. El
  // guard de `cargado` es lo que evita que la consulta reactiva pise lo que el
  // usuario acaba de teclear.
  const fijarMonto = monto.fijar;
  useEffect(() => {
    if (!editando || !existente || cargado) return;
    setTipo(existente.tipo);
    setTitulo(existente.titulo);
    setNota(existente.nota ?? '');
    setFecha(existente.fecha);
    setCategoriaId(existente.categoria_id);
    setCuentaId(existente.cuenta_id);
    fijarMonto(existente.monto);
    setCargado(true);
  }, [editando, existente, cargado, fijarMonto]);

  const categoriasDelTipo = useMemo(
    () => categorias.filter((c) => c.tipo === tipo),
    [categorias, tipo],
  );

  // Si al cambiar de tipo la categoría elegida ya no aplica, se suelta.
  useEffect(() => {
    if (categoriaId !== null && !categoriasDelTipo.some((c) => c.id === categoriaId)) {
      setCategoriaId(null);
    }
  }, [categoriasDelTipo, categoriaId]);

  // La primera cuenta viene preseleccionada: en la práctica casi siempre es la
  // que se quiere, y ahorra un toque en el caso más común.
  useEffect(() => {
    if (cuentaId === null && cuentas.length > 0 && !editando) {
      setCuentaId(cuentas[0]?.id ?? null);
    }
  }, [cuentas, cuentaId, editando]);

  const listoParaEditar = !editando || cargado;
  const puedeGuardar =
    listoParaEditar && monto.valor > 0 && titulo.trim().length > 0 && !guardando;

  const guardar = async (yOtro: boolean) => {
    if (!puedeGuardar) return;
    setGuardando(true);

    try {
      if (editando && id) {
        await actualizarMovimiento(id, {
          fecha,
          titulo,
          nota: nota.trim() || null,
          tipo,
          categoria_id: categoriaId,
          cuenta_id: cuentaId,
          monto: monto.valor,
        });
        navegar(-1);
        return;
      }

      await crearMovimiento(userId, {
        fecha,
        titulo,
        nota: nota.trim() || null,
        tipo,
        categoria_id: categoriaId,
        cuenta_id: cuentaId,
        monto: monto.valor,
      });

      if (yOtro) {
        // Se conservan fecha, tipo, categoría y cuenta: registrar varios gastos
        // seguidos del súper es el caso que más se repite.
        monto.limpiar();
        setTitulo('');
        setNota('');
        setGuardando(false);
        return;
      }

      navegar('/');
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    if (!id) return;
    await borrarMovimiento(id);
    navegar('/movimientos');
  };

  const colorMonto = tipo === 'gasto' ? 'var(--color-accent-800)' : 'var(--color-accent-2-700)';

  return (
    <HojaModal
      titulo={editando ? 'Editar movimiento' : 'Nuevo movimiento'}
      onCerrar={() => navegar(-1)}
      accion={
        editando ? (
          <button
            type="button"
            className="limpio"
            onClick={eliminar}
            style={{ fontSize: 13.5, color: 'var(--color-accent-700)', fontWeight: 600 }}
          >
            Borrar
          </button>
        ) : null
      }
    >
      {/* ── Gasto / Ingreso ────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          background: 'var(--color-neutral-200)',
          borderRadius: 999,
          padding: 5,
          gap: 5,
        }}
        role="tablist"
        aria-label="Tipo de movimiento"
      >
        {(['gasto', 'ingreso'] as const).map((t) => {
          const activo = tipo === t;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={activo}
              className="limpio"
              onClick={() => setTipo(t)}
              style={{
                flex: 1,
                textAlign: 'center',
                background: activo ? 'var(--color-accent)' : 'transparent',
                color: activo ? 'var(--color-bg)' : 'var(--color-neutral-700)',
                borderRadius: 999,
                padding: '10px 0',
                fontFamily: activo ? 'var(--font-heading)' : 'var(--font-body)',
                fontWeight: activo ? 400 : 600,
                fontSize: 14,
              }}
            >
              {t === 'gasto' ? 'Gasto' : 'Ingreso'}
            </button>
          );
        })}
      </div>

      {/* ── Monto ──────────────────────────────────────────────────── */}
      <div style={{ textAlign: 'center', padding: '26px 0 18px' }}>
        <div
          style={{
            fontSize: 12,
            letterSpacing: '.09em',
            textTransform: 'uppercase',
            color: 'var(--color-neutral-600)',
            fontWeight: 700,
          }}
        >
          Monto
        </div>
        <div
          aria-live="polite"
          style={{
            fontFamily: 'var(--font-heading)',
            fontSize: 52,
            lineHeight: 1.1,
            marginTop: 8,
            color: colorMonto,
            minHeight: 58,
          }}
        >
          {montoEnPantalla(monto.texto)}
        </div>
      </div>

      <Teclado onTecla={monto.pulsar} />

      {/* ── Descripción ────────────────────────────────────────────── */}
      <div style={{ marginTop: 22 }}>
        <label className="rotulo" htmlFor="titulo" style={{ display: 'block', marginBottom: 8 }}>
          Descripción
        </label>
        <input
          id="titulo"
          className="campo"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder={tipo === 'gasto' ? 'Súper La Torre' : 'Sueldo de julio'}
          autoComplete="off"
          enterKeyHint="done"
        />
      </div>

      {/* ── Categoría ──────────────────────────────────────────────── */}
      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Categoría
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {categoriasDelTipo.map((c) => {
          const activa = categoriaId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              className="limpio"
              onClick={() => setCategoriaId(activa ? null : c.id)}
              aria-pressed={activa}
              style={{
                borderRadius: 999,
                padding: '9px 15px',
                fontSize: 13,
                fontWeight: 600,
                background: activa ? 'var(--color-accent)' : 'var(--color-neutral-100)',
                color: activa ? 'var(--color-bg)' : 'var(--color-text)',
                border: `1px solid ${activa ? 'var(--color-accent)' : 'var(--color-divider)'}`,
              }}
            >
              {c.nombre}
            </button>
          );
        })}
        <button
          type="button"
          className="limpio"
          onClick={() => navegar('/categorias/nueva')}
          style={{
            borderRadius: 999,
            padding: '9px 15px',
            fontSize: 13,
            fontWeight: 600,
            background: 'transparent',
            color: 'var(--color-neutral-700)',
            border: '1px solid var(--color-neutral-400)',
          }}
        >
          Otra…
        </button>
      </div>

      {/* ── Cuenta ─────────────────────────────────────────────────── */}
      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Cuenta o método
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        {cuentas.map((c) => {
          const activa = cuentaId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              className="limpio"
              onClick={() => setCuentaId(c.id)}
              aria-pressed={activa}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 13,
                background: 'var(--color-neutral-100)',
                border: `1px solid ${activa ? 'var(--color-accent)' : 'var(--color-divider)'}`,
                borderRadius: 'var(--radius-md)',
                padding: '13px 15px',
                boxShadow: 'var(--shadow-sm)',
                width: '100%',
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 999,
                  background: c.tinte,
                  flex: 'none',
                }}
              />
              <div style={{ flex: 1, textAlign: 'left' }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{c.nombre}</div>
                <div style={{ fontSize: 11.5, color: 'var(--color-neutral-600)' }}>
                  {c.tipo === 'credito' ? 'Tarjeta de crédito' : q(c.saldo_inicial)}
                </div>
              </div>
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 999,
                  border: `2.75px solid ${activa ? 'var(--color-accent)' : 'var(--color-neutral-400)'}`,
                  background: activa ? 'var(--color-accent)' : 'transparent',
                  flex: 'none',
                }}
              />
            </button>
          );
        })}
      </div>

      {/* ── Fecha y nota ───────────────────────────────────────────── */}
      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Cuándo
      </div>
      <input
        type="date"
        className="campo"
        value={fecha}
        max={hoy()}
        onChange={(e) => setFecha(e.target.value || hoy())}
        aria-label={`Fecha: ${fechaCompleta(fecha)}`}
      />

      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Nota (opcional)
      </div>
      <textarea
        className="campo"
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        placeholder="Despensa de la quincena…"
      />

      {/* ── Acciones ───────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 10, marginTop: 26 }}>
        {editando ? (
          <BotonGrande onClick={() => void guardar(false)} deshabilitado={!puedeGuardar}>
            Guardar cambios
          </BotonGrande>
        ) : (
          <>
            <BotonGrande
              tipo="secundario"
              onClick={() => void guardar(true)}
              deshabilitado={!puedeGuardar}
            >
              Guardar y otro
            </BotonGrande>
            <BotonGrande onClick={() => void guardar(false)} deshabilitado={!puedeGuardar}>
              Guardar
            </BotonGrande>
          </>
        )}
      </div>

      {!puedeGuardar && !guardando ? (
        <div
          style={{
            marginTop: 12,
            fontSize: 12,
            color: 'var(--color-neutral-600)',
            textAlign: 'center',
          }}
        >
          Escribe un monto y una descripción para guardar.
        </div>
      ) : null}
    </HojaModal>
  );
}
