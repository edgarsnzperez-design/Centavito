import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconoChevron, IconoDescargar, IconoMas } from '../componentes/Iconos';
import { BotonGrande, FilaAjuste, Interruptor, Tarjeta } from '../componentes/Piezas';
import { actualizarPerfil } from '../datos/repos';
import { borrarTodosLosMovimientos, cargarDatosDeEjemplo, ETIQUETA_TIPO_CUENTA } from '../datos/semilla';
import { saldoCuenta } from '../dominio/calculos';
import { fechaLarga, periodoDe } from '../dominio/fechas';
import { haceCuanto, q, tamanioArchivo } from '../dominio/formato';
import { useCuentas, useExportaciones, useMovimientos, usePerfil } from '../estado/datos';
import { useSesion, useUsuarioId } from '../estado/sesion';
import { EstadoSincronia } from '../sync/EstadoSincronia';

export function Ajustes() {
  const navegar = useNavigate();
  const userId = useUsuarioId();
  const { correo, esLocal, cerrarSesion } = useSesion();

  const perfil = usePerfil();
  const cuentas = useCuentas();
  const movimientos = useMovimientos();
  const exportaciones = useExportaciones();

  const [confirmando, setConfirmando] = useState<'borrar' | 'salir' | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const nombre = perfil?.nombre ?? 'Tú';
  const correoVisible = perfil?.correo || correo || 'Solo en este dispositivo';

  const ejecutar = async (accion: () => Promise<unknown>) => {
    setOcupado(true);
    try {
      await accion();
    } finally {
      setOcupado(false);
      setConfirmando(null);
    }
  };

  return (
    <div className="pantalla">
      <div className="pantalla__titulo" style={{ marginBottom: 16 }}>
        Ajustes
      </div>

      {/* ── Perfil ─────────────────────────────────────────────────── */}
      <button
        type="button"
        className="limpio"
        onClick={() => navegar('/perfil')}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          background: 'var(--color-neutral-100)',
          borderRadius: 'var(--radius-lg)',
          padding: 17,
          boxShadow: 'var(--shadow-sm)',
          width: '100%',
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 999,
            background: 'var(--color-accent-200)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--font-heading)',
            fontSize: 20,
            color: 'var(--color-accent-800)',
            flex: 'none',
          }}
        >
          {nombre.charAt(0).toUpperCase()}
        </div>
        <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
          <div style={{ fontSize: 15.5, fontWeight: 700 }}>{nombre}</div>
          <div
            style={{
              fontSize: 12,
              color: 'var(--color-neutral-600)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {correoVisible}
          </div>
        </div>
        <IconoChevron tam={15} className="icono-flecha" />
      </button>

      {/* ── Sincronía ──────────────────────────────────────────────── */}
      <EstadoSincronia />

      {/* ── Cuentas ────────────────────────────────────────────────── */}
      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Tus cuentas
      </div>
      <Tarjeta padding="4px 17px">
        {cuentas.map((c, i) => {
          const saldo = saldoCuenta(c, movimientos);
          return (
          <button
            key={c.id}
            type="button"
            className="limpio"
            onClick={() => navegar(`/cuentas/${c.id}`)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 13,
              padding: '14px 0',
              borderBottom: i === cuentas.length - 1 ? 0 : '1px solid var(--color-divider)',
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
            <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{c.nombre}</div>
              <div style={{ fontSize: 11.5, color: 'var(--color-neutral-600)' }}>
                {ETIQUETA_TIPO_CUENTA[c.tipo]}
                {c.corte_dia ? ` · corte el ${c.corte_dia}` : ''}
              </div>
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap' }}>
              {q(saldo, { signo: saldo < 0 })}
            </div>
          </button>
          );
        })}
      </Tarjeta>

      <button
        type="button"
        className="limpio"
        onClick={() => navegar('/cuentas/nueva')}
        style={{
          marginTop: 10,
          width: '100%',
          border: '1px dashed var(--color-neutral-400)',
          borderRadius: 'var(--radius-lg)',
          padding: 14,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          color: 'var(--color-neutral-700)',
        }}
      >
        <IconoMas tam={18} className="icono-buscar" />
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>Añadir una cuenta</span>
      </button>

      {/* ── Preferencias ───────────────────────────────────────────── */}
      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Preferencias
      </div>
      <Tarjeta padding="4px 17px">
        <FilaAjuste etiqueta="Categorías" onClick={() => navegar('/categorias')}>
          <IconoChevron tam={14} className="icono-flecha" />
        </FilaAjuste>

        <FilaAjuste etiqueta="Moneda" valor="Quetzal (Q)" />

        <FilaAjuste etiqueta="Exportar a Excel" onClick={() => navegar('/exportar')}>
          <IconoChevron tam={14} className="icono-flecha" />
        </FilaAjuste>

        <FilaAjuste
          etiqueta="Atajo de iPhone"
          valor={esLocal ? 'necesita nube' : undefined}
          onClick={() => navegar('/atajos')}
        >
          <IconoChevron tam={14} className="icono-flecha" />
        </FilaAjuste>

        <FilaAjuste etiqueta="Envío mensual automático" ultima>
          <Interruptor
            activo={perfil?.export_auto ?? false}
            etiqueta="Envío mensual automático"
            onChange={(valor) => void actualizarPerfil(userId, { export_auto: valor })}
          />
        </FilaAjuste>
      </Tarjeta>

      {perfil?.export_auto ? (
        <div
          style={{
            marginTop: 10,
            fontSize: 12,
            color: 'var(--color-neutral-600)',
            lineHeight: 1.5,
            padding: '0 4px',
          }}
        >
          De momento esto solo guarda tu preferencia: la app todavía no envía correos, así que el
          1 de cada mes tendrás que entrar a Exportar y descargar el archivo.
        </div>
      ) : null}

      {/* ── Exportaciones recientes ────────────────────────────────── */}
      {exportaciones.length > 0 ? (
        <>
          <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
            Exportaciones recientes
          </div>
          <Tarjeta padding="4px 17px">
            {exportaciones.map((e, i) => (
              <div
                key={e.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 13,
                  padding: '14px 0',
                  borderBottom:
                    i === exportaciones.length - 1 ? 0 : '1px solid var(--color-divider)',
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: 'var(--color-accent-2-600)',
                    flex: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-heading)',
                    fontSize: 12,
                    color: '#f0fae1',
                  }}
                >
                  X
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {e.nombre}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-neutral-600)' }}>
                    {fechaLarga(e.generado_en.slice(0, 10))} · {tamanioArchivo(e.bytes)}
                  </div>
                </div>
                <IconoDescargar tam={17} className="icono-export" />
              </div>
            ))}
          </Tarjeta>
        </>
      ) : null}

      {/* ── Datos ──────────────────────────────────────────────────── */}
      <div className="rotulo" style={{ margin: '22px 2px 10px' }}>
        Datos
      </div>
      <Tarjeta padding="4px 17px">
        <FilaAjuste
          etiqueta="Cargar datos de ejemplo"
          valor={movimientos.length === 0 ? undefined : 'ya hay datos'}
          onClick={
            movimientos.length === 0
              ? () => void ejecutar(() => cargarDatosDeEjemplo(userId))
              : undefined
          }
        />
        <FilaAjuste
          etiqueta="Borrar todos los movimientos"
          valor={`${movimientos.length}`}
          onClick={() => setConfirmando('borrar')}
          ultima={esLocal}
        />
        {!esLocal ? (
          <FilaAjuste etiqueta="Cerrar sesión" onClick={() => setConfirmando('salir')} ultima />
        ) : null}
      </Tarjeta>

      <div
        style={{
          marginTop: 22,
          textAlign: 'center',
          fontSize: 11.5,
          color: 'var(--color-neutral-600)',
          lineHeight: 1.6,
        }}
      >
        Centavo · {movimientos.length} movimientos guardados
        {movimientos[0] ? (
          <>
            <br />
            El último, {fechaLarga(movimientos[0].fecha)} de {periodoDe(movimientos[0].fecha).slice(0, 4)}
          </>
        ) : null}
        {perfil ? (
          <>
            <br />
            Cuenta creada {haceCuanto(perfil.creado_en)}
          </>
        ) : null}
      </div>

      {/* ── Confirmaciones ─────────────────────────────────────────── */}
      {confirmando !== null ? (
        <div
          className="dialog-backdrop"
          style={{ zIndex: 40 }}
          onClick={() => setConfirmando(null)}
          role="presentation"
        >
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dialog-title">
              {confirmando === 'borrar' ? '¿Borrar todo?' : '¿Cerrar sesión?'}
            </div>
            <div className="dialog-body">
              {confirmando === 'borrar'
                ? `Se van a borrar los ${movimientos.length} movimientos y los presupuestos. Tus cuentas y categorías se quedan. Esto no se puede deshacer.`
                : 'Se borrarán los datos guardados en este dispositivo. Volverán a bajarse cuando entres de nuevo.'}
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <BotonGrande tipo="secundario" onClick={() => setConfirmando(null)}>
                Cancelar
              </BotonGrande>
              <BotonGrande
                deshabilitado={ocupado}
                onClick={() =>
                  void ejecutar(
                    confirmando === 'borrar'
                      ? () => borrarTodosLosMovimientos(userId)
                      : cerrarSesion,
                  )
                }
              >
                {confirmando === 'borrar' ? 'Borrar' : 'Salir'}
              </BotonGrande>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
