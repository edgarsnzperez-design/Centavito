import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconoAtras, IconoDescargar, IconoPalomita } from '../componentes/Iconos';
import { BotonGrande, Interruptor, Tarjeta } from '../componentes/Piezas';
import { actualizarPerfil, registrarExportacion } from '../datos/repos';
import type { FormatoExport } from '../datos/tipos';
import { delPeriodo } from '../dominio/calculos';
import { descargar, nombreArchivo } from '../dominio/exportar';
import { nombrePeriodo, periodoActual, periodoSiguiente } from '../dominio/fechas';
import {
  useCategorias,
  useCuentas,
  useMovimientosDelPeriodo,
  usePerfil,
  usePresupuestos,
} from '../estado/datos';
import { useUsuarioId } from '../estado/sesion';

export function Exportar() {
  const navegar = useNavigate();
  const userId = useUsuarioId();

  const [periodo, setPeriodo] = useState(periodoActual());
  const [descargado, setDescargado] = useState(false);

  const perfil = usePerfil();
  const categorias = useCategorias();
  const cuentas = useCuentas();
  const presupuestos = usePresupuestos(periodo);
  const movimientos = useMovimientosDelPeriodo(periodo);

  const delMes = delPeriodo(movimientos, periodo);
  const formato: FormatoExport = perfil?.export_formato ?? 'xlsx';
  const centavos = perfil?.export_centavos ?? true;
  const hojas = formato === 'xlsx' ? 3 : 1;
  const archivo = nombreArchivo(periodo, formato);

  const exportar = async () => {
    if (delMes.length === 0) return;
    const resultado = descargar({
      periodo,
      formato,
      centavos,
      movimientos: delMes,
      categorias,
      cuentas,
      presupuestos,
    });
    await registrarExportacion(userId, {
      nombre: resultado.nombre,
      formato,
      bytes: resultado.bytes,
    });
    setDescargado(true);
  };

  const incluye = [
    { nombre: 'Movimientos', detalle: `${delMes.length} ${delMes.length === 1 ? 'fila' : 'filas'}` },
    { nombre: 'Resumen del mes', detalle: formato === 'xlsx' ? 'Hoja aparte' : 'Solo en Excel' },
    { nombre: 'Presupuestos', detalle: formato === 'xlsx' ? 'Hoja aparte' : 'Solo en Excel' },
    { nombre: 'Cuenta y método de pago', detalle: 'Columna' },
  ];

  return (
    <div className="pantalla">
      <button
        type="button"
        className="limpio"
        onClick={() => navegar('/ajustes')}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 13.5,
          color: 'var(--color-neutral-600)',
          fontWeight: 600,
          marginBottom: 12,
        }}
      >
        <IconoAtras tam={14} className="icono-flecha" />
        Ajustes
      </button>

      <div className="pantalla__titulo">Exportar</div>
      <div style={{ fontSize: 13, color: 'var(--color-neutral-700)', marginTop: 6, lineHeight: 1.5 }}>
        Tu registro completo en una hoja de cálculo, con una fila por movimiento.
      </div>

      {/* ── Envío automático ───────────────────────────────────────── */}
      <div
        style={{
          marginTop: 20,
          background: 'var(--color-accent-2-200)',
          borderRadius: 'var(--radius-lg)',
          padding: 20,
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div
              style={{
                fontSize: 11.5,
                letterSpacing: '.08em',
                textTransform: 'uppercase',
                fontWeight: 700,
                color: 'var(--color-accent-2-800)',
              }}
            >
              Recordatorio mensual
            </div>
            <div
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: 19,
                marginTop: 6,
                color: 'var(--color-accent-2-900)',
              }}
            >
              Cada 1 de mes
            </div>
          </div>
          <Interruptor
            activo={perfil?.export_auto ?? false}
            ancho={56}
            etiqueta="Recordatorio mensual de exportación"
            onChange={(valor) => void actualizarPerfil(userId, { export_auto: valor })}
          />
        </div>

        <div style={{ height: 1, background: 'rgba(32,30,29,.14)', margin: '16px 0' }} />

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            fontSize: 13,
            color: 'var(--color-accent-2-900)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
            <span>Próximo aviso</span>
            <strong>1 de {nombrePeriodo(periodoSiguiente(periodo)).toLowerCase()}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
            <span>Formato</span>
            <button
              type="button"
              className="limpio"
              onClick={() =>
                void actualizarPerfil(userId, {
                  export_formato: formato === 'xlsx' ? 'csv' : 'xlsx',
                })
              }
              style={{ fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 3 }}
            >
              {formato === 'xlsx' ? 'Excel (.xlsx)' : 'CSV (.csv)'}
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
            <span>Centavos</span>
            <button
              type="button"
              className="limpio"
              onClick={() => void actualizarPerfil(userId, { export_centavos: !centavos })}
              style={{ fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 3 }}
            >
              {centavos ? 'Con decimales' : 'Redondeado'}
            </button>
          </div>
        </div>

        <div
          style={{
            marginTop: 14,
            fontSize: 11.5,
            color: 'var(--color-accent-2-800)',
            lineHeight: 1.5,
          }}
        >
          El aviso es solo dentro de la app: Centavo todavía no envía correos.
        </div>
      </div>

      {/* ── Qué incluye ────────────────────────────────────────────── */}
      <div className="rotulo" style={{ margin: '18px 2px 10px' }}>
        Qué incluye
      </div>
      <Tarjeta padding="6px 17px">
        {incluye.map((i, indice) => (
          <div
            key={i.nombre}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '13px 0',
              borderBottom: indice === incluye.length - 1 ? 0 : '1px solid var(--color-divider)',
            }}
          >
            <div
              style={{
                width: 22,
                height: 22,
                borderRadius: 999,
                background: 'var(--color-accent-2-600)',
                flex: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconoPalomita tam={13} className="icono-palomita" />
            </div>
            <span style={{ flex: 1, fontSize: 13.5, fontWeight: 600 }}>{i.nombre}</span>
            <span style={{ fontSize: 12, color: 'var(--color-neutral-600)' }}>{i.detalle}</span>
          </div>
        ))}
      </Tarjeta>

      {/* ── Descarga ───────────────────────────────────────────────── */}
      <div
        style={{
          marginTop: 18,
          background: 'var(--color-neutral-100)',
          borderRadius: 'var(--radius-lg)',
          padding: 17,
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              flex: 'none',
              background: 'var(--color-accent-2-600)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--font-heading)',
              fontSize: 15,
              color: '#f0fae1',
            }}
          >
            X
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: 14,
                fontWeight: 700,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {archivo}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--color-neutral-600)' }}>
              {delMes.length === 0
                ? 'sin movimientos este mes'
                : `${delMes.length} ${delMes.length === 1 ? 'movimiento' : 'movimientos'} · ${hojas} ${hojas === 1 ? 'hoja' : 'hojas'} · listo`}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 15 }}>
          <BotonGrande onClick={() => void exportar()} deshabilitado={delMes.length === 0}>
            <IconoDescargar tam={19} className="icono-descarga" />
            {delMes.length === 0
              ? 'Nada que exportar'
              : descargado
                ? 'Descargado — bajar otra vez'
                : `Descargar ${formato === 'xlsx' ? 'Excel' : 'CSV'} de ${nombrePeriodo(periodo).split(' ')[0]?.toLowerCase()}`}
          </BotonGrande>
        </div>

        <div style={{ marginTop: 11 }}>
          <BotonGrande tipo="secundario" onClick={() => setPeriodo(periodoAnteriorSeguro(periodo))}>
            Cambiar mes: {nombrePeriodo(periodo)}
          </BotonGrande>
        </div>
      </div>

      <div
        style={{
          marginTop: 16,
          fontSize: 12,
          color: 'var(--color-neutral-600)',
          textAlign: 'center',
          lineHeight: 1.5,
        }}
      >
        Las últimas 6 descargas quedan guardadas en Ajustes.
      </div>
    </div>
  );
}

/** Retrocede un mes; al llegar a un año atrás vuelve al mes actual. */
function periodoAnteriorSeguro(periodo: string): string {
  const [anio, mes] = [Number(periodo.slice(0, 4)), Number(periodo.slice(5, 7))];
  const anterior = mes === 1 ? `${anio - 1}-12` : `${anio}-${String(mes - 1).padStart(2, '0')}`;
  const actual = periodoActual();
  const hace12 = restarMeses(actual, 11);
  return anterior < hace12 ? actual : anterior;
}

function restarMeses(periodo: string, meses: number): string {
  let anio = Number(periodo.slice(0, 4));
  let mes = Number(periodo.slice(5, 7)) - meses;
  while (mes <= 0) {
    mes += 12;
    anio -= 1;
  }
  return `${anio}-${String(mes).padStart(2, '0')}`;
}
