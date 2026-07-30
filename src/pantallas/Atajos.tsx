import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { HojaModal } from '../componentes/HojaModal';
import { BotonGrande, Tarjeta } from '../componentes/Piezas';
import { crearLlave, listarLlaves, revocarLlave, type LlaveAtajo, type LlaveNueva } from '../atajos/llaves';
import { haceCuanto } from '../dominio/formato';
import { useSesion, useUsuarioId } from '../estado/sesion';

/**
 * Pantalla para conectar el Atajo de iPhone.
 *
 * Todo el peso de la pantalla está en el momento en que se enseña el token:
 * es la única vez que existe en claro, así que hay que dejarlo clarísimo y
 * dar el botón de copiar bien a mano. Lo demás —la lista, revocar— es
 * mantenimiento y puede ser discreto.
 */
export function Atajos() {
  const navegar = useNavigate();
  const userId = useUsuarioId();
  const { esLocal } = useSesion();

  const [llaves, setLlaves] = useState<LlaveAtajo[]>([]);
  const [recien, setRecien] = useState<LlaveNueva | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const base = window.location.origin;

  const recargar = useCallback(async () => {
    if (esLocal) return;
    try {
      setLlaves(await listarLlaves(userId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar las llaves.');
    }
  }, [userId, esLocal]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const generar = async () => {
    setOcupado(true);
    setError(null);
    try {
      setRecien(await crearLlave(userId, 'Atajo de iPhone'));
      await recargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo generar la llave.');
    } finally {
      setOcupado(false);
    }
  };

  const revocar = async (id: string) => {
    setOcupado(true);
    try {
      await revocarLlave(id);
      if (recien && recien.llave.id === id) setRecien(null);
      await recargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo revocar.');
    } finally {
      setOcupado(false);
    }
  };

  const copiar = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso de portapapeles el usuario todavía puede seleccionar y
      // copiar a mano, así que no vale la pena tratarlo como un fallo.
      setError('No se pudo copiar automáticamente. Selecciona el texto y cópialo.');
    }
  };

  // ── Modo local: no hay servidor al que mandar nada ──────────────────
  if (esLocal) {
    return (
      <HojaModal titulo="Atajos" onCerrar={() => navegar('/ajustes')} etiquetaCerrar="Ajustes">
        <Tarjeta padding="18px">
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>
            Esto necesita la nube
          </div>
          <div style={{ fontSize: 13, color: 'var(--color-neutral-700)', lineHeight: 1.6 }}>
            Ahora mismo Centavo está en modo local: tus datos viven solo en este navegador. El
            Atajo de iPhone manda el gasto por internet, así que necesita una cuenta y el backend
            configurado para tener dónde dejarlo.
          </div>
        </Tarjeta>
      </HojaModal>
    );
  }

  return (
    <HojaModal titulo="Atajos" onCerrar={() => navegar('/ajustes')} etiquetaCerrar="Ajustes">
      <div
        style={{
          fontSize: 13,
          color: 'var(--color-neutral-700)',
          lineHeight: 1.6,
          padding: '0 4px 16px',
        }}
      >
        Genera una llave y pégala en un Atajo de iPhone para registrar gastos sin abrir la app.
        Lo que registres aparecerá aquí en menos de un minuto.
      </div>

      {/* ── El token recién generado ─────────────────────────────────── */}
      {recien ? (
        <div style={{ marginBottom: 18 }}>
          <Tarjeta padding="18px">
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>
              Tu llave nueva
            </div>
            <div
              style={{
                fontSize: 12.5,
                color: 'var(--color-accent-800)',
                background: 'var(--color-accent-100)',
                borderRadius: 'var(--radius-sm, 8px)',
                padding: '8px 10px',
                lineHeight: 1.5,
                marginBottom: 12,
              }}
            >
              Cópiala ahora. Por seguridad no se guarda en ningún sitio y no vas a poder volver a
              verla. Si la pierdes, revoca esta y genera otra.
            </div>

            <div
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: 12,
                wordBreak: 'break-all',
                background: 'var(--color-neutral-200)',
                borderRadius: 8,
                padding: '10px 12px',
                lineHeight: 1.5,
                userSelect: 'all',
              }}
            >
              {recien.token}
            </div>

            <div style={{ marginTop: 12 }}>
              <BotonGrande onClick={() => void copiar(recien.token)}>
                {copiado ? 'Copiado' : 'Copiar la llave'}
              </BotonGrande>
            </div>
          </Tarjeta>

          {/* Los datos que hay que teclear en Atajos */}
          <div className="rotulo" style={{ margin: '18px 2px 10px' }}>
            Cómo armar el Atajo
          </div>
          <Tarjeta padding="18px">
            <Paso n={1}>
              Abre <b>Atajos</b> en el iPhone y crea uno nuevo con la acción{' '}
              <b>Obtener contenido de URL</b>.
            </Paso>
            <Paso n={2}>
              En la URL pon: <Codigo>{`${base}/api/atajo`}</Codigo>
            </Paso>
            <Paso n={3}>
              Toca <b>Mostrar más</b>, cambia el método a <b>POST</b> y el cuerpo a <b>JSON</b>.
            </Paso>
            <Paso n={4}>
              Añade estos campos de texto:
              <Codigo>
                {`token    ${recien.token}
tipo     gasto
monto    (Preguntar cada vez)
titulo   (Preguntar cada vez)`}
              </Codigo>
            </Paso>
            <Paso n={5} ultimo>
              Opcional: añade <b>categoria</b> y <b>cuenta</b> con el nombre exacto que usas en la
              app. Si no los mandas, el movimiento entra igual.
            </Paso>
          </Tarjeta>

          <div
            style={{
              marginTop: 12,
              fontSize: 11.5,
              color: 'var(--color-neutral-600)',
              lineHeight: 1.6,
              padding: '0 4px',
            }}
          >
            Cada llave admite hasta 60 peticiones por hora y 400 al día. Es muchísimo más de lo
            que gasta un uso normal; el tope está para que una llave filtrada no pueda llenarte la
            cuenta mientras te enteras y la revocas.
          </div>
        </div>
      ) : null}

      {/* ── Generar ──────────────────────────────────────────────────── */}
      {!recien ? (
        <div style={{ marginBottom: 18 }}>
          <BotonGrande deshabilitado={ocupado} onClick={() => void generar()}>
            {ocupado ? 'Generando…' : 'Generar una llave'}
          </BotonGrande>
        </div>
      ) : null}

      {error ? (
        <div
          style={{
            fontSize: 12.5,
            color: 'var(--color-accent-800)',
            lineHeight: 1.5,
            padding: '0 4px 14px',
          }}
        >
          {error}
        </div>
      ) : null}

      {/* ── Llaves activas ───────────────────────────────────────────── */}
      {llaves.length > 0 ? (
        <>
          <div className="rotulo" style={{ margin: '4px 2px 10px' }}>
            Llaves activas
          </div>
          <Tarjeta padding="4px 17px">
            {llaves.map((l, i) => (
              <div
                key={l.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 13,
                  padding: '14px 0',
                  borderBottom: i === llaves.length - 1 ? 0 : '1px solid var(--color-divider)',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{l.nombre}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-neutral-600)' }}>
                    {l.ultimo_uso_en
                      ? `Usada ${haceCuanto(l.ultimo_uso_en)}`
                      : 'Todavía sin usar'}
                  </div>
                </div>
                <button
                  type="button"
                  className="limpio"
                  disabled={ocupado}
                  onClick={() => void revocar(l.id)}
                  style={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: 'var(--color-accent-700)',
                  }}
                >
                  Revocar
                </button>
              </div>
            ))}
          </Tarjeta>
        </>
      ) : null}
    </HojaModal>
  );
}

// ── Piezas locales ───────────────────────────────────────────────────

function Paso({ n, children, ultimo }: { n: number; children: ReactNode; ultimo?: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 11,
        paddingBottom: ultimo ? 0 : 14,
        marginBottom: ultimo ? 0 : 14,
        borderBottom: ultimo ? 0 : '1px solid var(--color-divider)',
      }}
    >
      <div
        style={{
          width: 22,
          height: 22,
          borderRadius: 999,
          background: 'var(--color-accent-200)',
          color: 'var(--color-accent-800)',
          fontSize: 12,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flex: 'none',
        }}
      >
        {n}
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--color-neutral-800)', minWidth: 0 }}>
        {children}
      </div>
    </div>
  );
}

function Codigo({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 11.5,
        background: 'var(--color-neutral-200)',
        borderRadius: 7,
        padding: '8px 10px',
        marginTop: 7,
        lineHeight: 1.6,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-all',
        userSelect: 'all',
      }}
    >
      {children}
    </div>
  );
}
