import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { HojaModal } from '../componentes/HojaModal';
import { IconoChevron, IconoMas } from '../componentes/Iconos';
import { BotonGrande, Tarjeta } from '../componentes/Piezas';
import { db } from '../datos/db';
import {
  actualizarCategoria,
  actualizarCuenta,
  actualizarPerfil,
  borrarCategoria,
  borrarCuenta,
  crearCategoria,
  crearCuenta,
} from '../datos/repos';
import { COLORES_CATEGORIA, ETIQUETA_TIPO_CUENTA, TINTES_CUENTA } from '../datos/semilla';
import type { TipoCuenta, TipoMovimiento } from '../datos/tipos';
import { useCategorias, useCuentas, usePerfil } from '../estado/datos';
import { useSesion, useUsuarioId } from '../estado/sesion';

// ── Cuenta ───────────────────────────────────────────────────────────────

export function FormularioCuenta() {
  const { id } = useParams<{ id: string }>();
  const editando = id !== undefined && id !== 'nueva';
  const navegar = useNavigate();
  const userId = useUsuarioId();

  const existente = useLiveQuery(() => (editando && id ? db.cuentas.get(id) : undefined), [id, editando]);

  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoCuenta>('efectivo');
  const [saldo, setSaldo] = useState('');
  const [tinte, setTinte] = useState(TINTES_CUENTA[0] as string);
  const [corte, setCorte] = useState('');
  const [cargado, setCargado] = useState(false);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);

  useEffect(() => {
    if (!editando || !existente || cargado) return;
    setNombre(existente.nombre);
    setTipo(existente.tipo);
    setSaldo(String(existente.saldo_inicial));
    setTinte(existente.tinte);
    setCorte(existente.corte_dia ? String(existente.corte_dia) : '');
    setCargado(true);
  }, [editando, existente, cargado]);

  const guardar = async () => {
    const saldoNumero = Number(saldo.replace(/[^\d.-]/g, '')) || 0;
    const corteNumero = corte === '' ? null : Math.min(28, Math.max(1, Number(corte) || 1));

    if (editando && id) {
      await actualizarCuenta(id, {
        nombre,
        tipo,
        saldo_inicial: saldoNumero,
        tinte,
        corte_dia: tipo === 'credito' ? corteNumero : null,
      });
    } else {
      await crearCuenta(userId, {
        nombre,
        tipo,
        saldo_inicial: saldoNumero,
        tinte,
        corte_dia: tipo === 'credito' ? corteNumero : null,
      });
    }
    navegar('/ajustes');
  };

  const eliminar = async () => {
    if (!id) return;
    await borrarCuenta(id);
    navegar('/ajustes');
  };

  return (
    <HojaModal
      titulo={editando ? 'Editar cuenta' : 'Nueva cuenta'}
      onCerrar={() => navegar('/ajustes')}
      accion={
        editando ? (
          <button
            type="button"
            className="limpio"
            onClick={() => setConfirmandoBorrado(true)}
            style={{ fontSize: 13.5, color: 'var(--color-accent-700)', fontWeight: 600 }}
          >
            Borrar
          </button>
        ) : null
      }
    >
      <label className="rotulo" htmlFor="cuenta-nombre" style={{ display: 'block', marginBottom: 8 }}>
        Nombre
      </label>
      <input
        id="cuenta-nombre"
        className="campo"
        value={nombre}
        autoFocus={!editando}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Banrural"
        autoComplete="off"
      />

      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Tipo
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(Object.keys(ETIQUETA_TIPO_CUENTA) as TipoCuenta[]).map((t) => {
          const activo = tipo === t;
          return (
            <button
              key={t}
              type="button"
              className="limpio"
              onClick={() => setTipo(t)}
              aria-pressed={activo}
              style={{
                borderRadius: 999,
                padding: '9px 15px',
                fontSize: 13,
                fontWeight: 600,
                background: activo ? 'var(--color-accent)' : 'var(--color-neutral-100)',
                color: activo ? 'var(--color-bg)' : 'var(--color-text)',
                border: `1px solid ${activo ? 'var(--color-accent)' : 'var(--color-divider)'}`,
              }}
            >
              {ETIQUETA_TIPO_CUENTA[t]}
            </button>
          );
        })}
      </div>

      <label className="rotulo" htmlFor="cuenta-saldo" style={{ display: 'block', margin: '22px 2px 10px' }}>
        {tipo === 'credito' ? 'Saldo actual (negativo si debes)' : 'Saldo de partida'}
      </label>
      <input
        id="cuenta-saldo"
        className="campo"
        inputMode="decimal"
        value={saldo}
        onChange={(e) => setSaldo(e.target.value)}
        placeholder="0"
      />
      <div style={{ fontSize: 11.5, color: 'var(--color-neutral-600)', margin: '8px 4px 0', lineHeight: 1.5 }}>
        Es el punto de partida. A partir de ahí, la app le suma y le resta cada movimiento.
      </div>

      {tipo === 'credito' ? (
        <>
          <label className="rotulo" htmlFor="cuenta-corte" style={{ display: 'block', margin: '22px 2px 10px' }}>
            Día de corte
          </label>
          <input
            id="cuenta-corte"
            className="campo"
            inputMode="numeric"
            value={corte}
            onChange={(e) => setCorte(e.target.value)}
            placeholder="5"
          />
        </>
      ) : null}

      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Color
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        {TINTES_CUENTA.map((t) => (
          <button
            key={t}
            type="button"
            className="limpio"
            onClick={() => setTinte(t)}
            aria-label={`Color ${t}`}
            aria-pressed={tinte === t}
            style={{
              width: 40,
              height: 40,
              borderRadius: 999,
              background: t,
              border: `2.5px solid ${tinte === t ? 'var(--color-accent)' : 'transparent'}`,
            }}
          />
        ))}
      </div>

      <div style={{ marginTop: 28 }}>
        <BotonGrande onClick={() => void guardar()} deshabilitado={nombre.trim() === ''}>
          {editando ? 'Guardar cambios' : 'Crear cuenta'}
        </BotonGrande>
      </div>

      {confirmandoBorrado ? (
        <div
          className="dialog-backdrop"
          style={{ zIndex: 40 }}
          onClick={() => setConfirmandoBorrado(false)}
          role="presentation"
        >
          <div className="dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="dialog-title">¿Borrar «{nombre}»?</div>
            <div className="dialog-body">
              Los movimientos de esta cuenta no se borran: se quedan sin método de pago.
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <BotonGrande tipo="secundario" onClick={() => setConfirmandoBorrado(false)}>
                Cancelar
              </BotonGrande>
              <BotonGrande onClick={() => void eliminar()}>Borrar</BotonGrande>
            </div>
          </div>
        </div>
      ) : null}
    </HojaModal>
  );
}

// ── Lista de categorías ──────────────────────────────────────────────────

export function ListaCategorias() {
  const navegar = useNavigate();
  const categorias = useCategorias();

  const grupos: Array<[TipoMovimiento, string]> = [
    ['gasto', 'Gastos'],
    ['ingreso', 'Ingresos'],
  ];

  return (
    <HojaModal titulo="Categorías" onCerrar={() => navegar('/ajustes')} etiquetaCerrar="Ajustes">
      {grupos.map(([tipo, titulo]) => {
        const delGrupo = categorias.filter((c) => c.tipo === tipo);
        return (
          <div key={tipo} style={{ marginBottom: 18 }}>
            <div className="rotulo" style={{ margin: '4px 2px 10px' }}>
              {titulo}
            </div>
            <Tarjeta padding="4px 17px">
              {delGrupo.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  className="limpio"
                  onClick={() => navegar(`/categorias/${c.id}`)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 13,
                    padding: '14px 0',
                    borderBottom: i === delGrupo.length - 1 ? 0 : '1px solid var(--color-divider)',
                    width: '100%',
                  }}
                >
                  <div
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 999,
                      background: c.color,
                      flex: 'none',
                    }}
                  />
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 600, textAlign: 'left' }}>
                    {c.nombre}
                  </span>
                  <IconoChevron tam={14} className="icono-flecha" />
                </button>
              ))}
            </Tarjeta>
          </div>
        );
      })}

      <button
        type="button"
        className="limpio"
        onClick={() => navegar('/categorias/nueva')}
        style={{
          width: '100%',
          border: '1px dashed var(--color-neutral-400)',
          borderRadius: 'var(--radius-lg)',
          padding: 16,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          color: 'var(--color-neutral-700)',
        }}
      >
        <IconoMas tam={19} className="icono-buscar" />
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>Crear una categoría nueva</span>
      </button>
    </HojaModal>
  );
}

// ── Categoría ────────────────────────────────────────────────────────────

export function FormularioCategoria() {
  const { id } = useParams<{ id: string }>();
  const editando = id !== undefined && id !== 'nueva';
  const navegar = useNavigate();
  const userId = useUsuarioId();

  const existente = useLiveQuery(
    () => (editando && id ? db.categorias.get(id) : undefined),
    [id, editando],
  );

  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoMovimiento>('gasto');
  const [paleta, setPaleta] = useState(0);
  const [cargado, setCargado] = useState(false);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);

  useEffect(() => {
    if (!editando || !existente || cargado) return;
    setNombre(existente.nombre);
    setTipo(existente.tipo);
    const indice = COLORES_CATEGORIA.findIndex((p) => p.color === existente.color);
    setPaleta(indice === -1 ? 0 : indice);
    setCargado(true);
  }, [editando, existente, cargado]);

  const elegida = COLORES_CATEGORIA[paleta] ?? (COLORES_CATEGORIA[0] as (typeof COLORES_CATEGORIA)[number]);

  const guardar = async () => {
    const colores = {
      color: elegida.color,
      tinte: elegida.tinte,
      tinta_icono: elegida.tinta_icono,
    };
    if (editando && id) {
      await actualizarCategoria(id, { nombre, tipo, ...colores });
    } else {
      await crearCategoria(userId, { nombre, tipo, ...colores });
    }
    navegar(-1);
  };

  const eliminar = async () => {
    if (!id) return;
    await borrarCategoria(id);
    navegar('/categorias');
  };

  return (
    <HojaModal
      titulo={editando ? 'Editar categoría' : 'Nueva categoría'}
      onCerrar={() => navegar(-1)}
      accion={
        editando ? (
          <button
            type="button"
            className="limpio"
            onClick={() => setConfirmandoBorrado(true)}
            style={{ fontSize: 13.5, color: 'var(--color-accent-700)', fontWeight: 600 }}
          >
            Borrar
          </button>
        ) : null
      }
    >
      <label className="rotulo" htmlFor="cat-nombre" style={{ display: 'block', marginBottom: 8 }}>
        Nombre
      </label>
      <input
        id="cat-nombre"
        className="campo"
        value={nombre}
        autoFocus={!editando}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Mascota"
        autoComplete="off"
      />

      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Para qué
      </div>
      <div
        style={{
          display: 'flex',
          background: 'var(--color-neutral-200)',
          borderRadius: 999,
          padding: 5,
          gap: 5,
        }}
      >
        {(['gasto', 'ingreso'] as const).map((t) => {
          const activo = tipo === t;
          return (
            <button
              key={t}
              type="button"
              className="limpio"
              onClick={() => setTipo(t)}
              aria-pressed={activo}
              style={{
                flex: 1,
                textAlign: 'center',
                background: activo ? 'var(--color-accent)' : 'transparent',
                color: activo ? 'var(--color-bg)' : 'var(--color-neutral-700)',
                borderRadius: 999,
                padding: '10px 0',
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              {t === 'gasto' ? 'Gastos' : 'Ingresos'}
            </button>
          );
        })}
      </div>

      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Color
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {COLORES_CATEGORIA.map((p, i) => (
          <button
            key={p.nombre}
            type="button"
            className="limpio"
            onClick={() => setPaleta(i)}
            aria-label={p.nombre}
            aria-pressed={paleta === i}
            style={{
              width: 44,
              height: 44,
              borderRadius: 999,
              background: p.color,
              border: `2.5px solid ${paleta === i ? 'var(--color-text)' : 'transparent'}`,
            }}
          />
        ))}
      </div>

      <div style={{ marginTop: 28 }}>
        <BotonGrande onClick={() => void guardar()} deshabilitado={nombre.trim() === ''}>
          {editando ? 'Guardar cambios' : 'Crear categoría'}
        </BotonGrande>
      </div>

      {confirmandoBorrado ? (
        <div
          className="dialog-backdrop"
          style={{ zIndex: 40 }}
          onClick={() => setConfirmandoBorrado(false)}
          role="presentation"
        >
          <div className="dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="dialog-title">¿Borrar «{nombre}»?</div>
            <div className="dialog-body">
              Sus movimientos se quedan, pero sin categoría. También se borra su presupuesto.
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <BotonGrande tipo="secundario" onClick={() => setConfirmandoBorrado(false)}>
                Cancelar
              </BotonGrande>
              <BotonGrande onClick={() => void eliminar()}>Borrar</BotonGrande>
            </div>
          </div>
        </div>
      ) : null}
    </HojaModal>
  );
}

// ── Perfil ───────────────────────────────────────────────────────────────

export function FormularioPerfil() {
  const navegar = useNavigate();
  const userId = useUsuarioId();
  const { correo, esLocal } = useSesion();
  const perfil = usePerfil();
  const cuentas = useCuentas();

  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    if (!perfil || cargado) return;
    setNombre(perfil.nombre);
    setTelefono(perfil.telefono ?? '');
    setCargado(true);
  }, [perfil, cargado]);

  const guardar = async () => {
    await actualizarPerfil(userId, {
      nombre: nombre.trim() || 'Tú',
      telefono: telefono.trim() || null,
    });
    navegar('/ajustes');
  };

  return (
    <HojaModal titulo="Tu perfil" onCerrar={() => navegar('/ajustes')} etiquetaCerrar="Ajustes">
      <label className="rotulo" htmlFor="perfil-nombre" style={{ display: 'block', marginBottom: 8 }}>
        Cómo te llamamos
      </label>
      <input
        id="perfil-nombre"
        className="campo"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ana"
        autoComplete="given-name"
      />
      <div style={{ fontSize: 11.5, color: 'var(--color-neutral-600)', margin: '8px 4px 0' }}>
        Es el «Hola, ___» de la pantalla de inicio.
      </div>

      <label className="rotulo" htmlFor="perfil-telefono" style={{ display: 'block', margin: '18px 0 8px' }}>
        Teléfono
      </label>
      <input
        id="perfil-telefono"
        className="campo"
        type="tel"
        inputMode="tel"
        value={telefono}
        onChange={(e) => setTelefono(e.target.value)}
        placeholder="5555 5555"
        autoComplete="tel"
      />

      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Cuenta
      </div>
      <Tarjeta padding="4px 17px">
        <div style={{ display: 'flex', padding: '14px 0', borderBottom: '1px solid var(--color-divider)', fontSize: 14 }}>
          <span style={{ flex: 1, fontWeight: 600 }}>Correo</span>
          <span style={{ color: 'var(--color-neutral-600)' }}>
            {perfil?.correo || correo || '—'}
          </span>
        </div>
        <div style={{ display: 'flex', padding: '14px 0', borderBottom: '1px solid var(--color-divider)', fontSize: 14 }}>
          <span style={{ flex: 1, fontWeight: 600 }}>Moneda</span>
          <span style={{ color: 'var(--color-neutral-600)' }}>Quetzal (Q)</span>
        </div>
        <div style={{ display: 'flex', padding: '14px 0', fontSize: 14 }}>
          <span style={{ flex: 1, fontWeight: 600 }}>Cuentas</span>
          <span style={{ color: 'var(--color-neutral-600)' }}>{cuentas.length}</span>
        </div>
      </Tarjeta>

      {esLocal ? (
        <div
          style={{
            marginTop: 14,
            fontSize: 12,
            color: 'var(--color-neutral-600)',
            lineHeight: 1.5,
            padding: '0 4px',
          }}
        >
          Estás en modo local: los datos viven solo en este navegador. Si lo borras, se van con él.
        </div>
      ) : null}

      <div style={{ marginTop: 28 }}>
        <BotonGrande onClick={() => void guardar()}>Guardar</BotonGrande>
      </div>
    </HojaModal>
  );
}
