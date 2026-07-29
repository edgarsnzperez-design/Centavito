import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconoBuscar } from '../componentes/Iconos';
import { EstadoVacio, FilaMovimiento, Pildora, Tarjeta } from '../componentes/Piezas';
import { agruparPorDia, filtrar, FILTROS_VACIOS, type Filtros } from '../dominio/calculos';
import { fechaRelativa, nombrePeriodo, periodoActual } from '../dominio/fechas';
import { q } from '../dominio/formato';
import { indexar, useCategorias, useCuentas, useMovimientos } from '../estado/datos';

export function Movimientos() {
  const navegar = useNavigate();
  const categorias = useCategorias();
  const cuentas = useCuentas();
  const movimientos = useMovimientos();

  // Arranca sin filtros, con «Todo» encendido como en el diseño. Filtrar por
  // el mes en curso de entrada escondería movimientos viejos sin avisar.
  const [filtros, setFiltros] = useState<Filtros>({ ...FILTROS_VACIOS });

  const porCategoria = indexar(categorias);
  const porCuenta = indexar(cuentas);

  const grupos = useMemo(
    () => agruparPorDia(filtrar(movimientos, filtros)),
    [movimientos, filtros],
  );

  const total = grupos.reduce((s, g) => s + g.movimientos.length, 0);
  const hayFiltro =
    filtros.tipo !== 'todo' ||
    filtros.categoriaId !== null ||
    filtros.cuentaId !== null ||
    filtros.texto !== '' ||
    filtros.periodo !== null;
  // Sin ningún movimiento registrado, el mensaje útil es «empieza», no
  // «prueba a quitar filtros».
  const listaVacia = movimientos.length === 0;

  const cambiar = (parcial: Partial<Filtros>) => setFiltros((f) => ({ ...f, ...parcial }));

  // Solo se ofrecen como filtro las categorías que de verdad se han usado:
  // una tira de veinte píldoras muertas no ayuda a nadie.
  const categoriasUsadas = useMemo(() => {
    const usadas = new Set(movimientos.map((m) => m.categoria_id).filter(Boolean));
    return categorias.filter((c) => usadas.has(c.id));
  }, [movimientos, categorias]);

  return (
    <div className="pantalla">
      <div className="pantalla__titulo" style={{ marginBottom: 14 }}>
        Movimientos
      </div>

      {/* ── Búsqueda ───────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          background: 'var(--color-neutral-200)',
          borderRadius: 999,
          padding: '12px 16px',
          marginBottom: 14,
        }}
      >
        <IconoBuscar className="icono-buscar" />
        <input
          value={filtros.texto}
          onChange={(e) => cambiar({ texto: e.target.value })}
          placeholder="Buscar comercio o nota"
          aria-label="Buscar movimientos"
          className="limpio"
          style={{ flex: 1, fontSize: 14, minWidth: 0 }}
          type="search"
          autoComplete="off"
        />
      </div>

      {/* ── Filtros ────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
        <Pildora
          texto="Todo"
          activa={!hayFiltro}
          onClick={() => setFiltros({ ...FILTROS_VACIOS })}
        />
        <Pildora
          texto="Gastos"
          activa={filtros.tipo === 'gasto'}
          onClick={() => cambiar({ tipo: filtros.tipo === 'gasto' ? 'todo' : 'gasto' })}
        />
        <Pildora
          texto="Ingresos"
          activa={filtros.tipo === 'ingreso'}
          onClick={() => cambiar({ tipo: filtros.tipo === 'ingreso' ? 'todo' : 'ingreso' })}
        />
        <Pildora
          texto={nombrePeriodo(periodoActual()).split(' ')[0] ?? 'Este mes'}
          activa={filtros.periodo !== null}
          onClick={() => cambiar({ periodo: filtros.periodo === null ? periodoActual() : null })}
        />
        {categoriasUsadas.map((c) => (
          <Pildora
            key={c.id}
            texto={c.nombre}
            activa={filtros.categoriaId === c.id}
            color={c.color}
            onClick={() => cambiar({ categoriaId: filtros.categoriaId === c.id ? null : c.id })}
          />
        ))}
        {cuentas.map((c) => (
          <Pildora
            key={c.id}
            texto={c.nombre}
            activa={filtros.cuentaId === c.id}
            onClick={() => cambiar({ cuentaId: filtros.cuentaId === c.id ? null : c.id })}
          />
        ))}
      </div>

      {/* ── Resultados ─────────────────────────────────────────────── */}
      {total === 0 ? (
        <div style={{ marginTop: 26 }}>
          <EstadoVacio
            titulo={listaVacia ? 'Aún no hay movimientos' : 'Nada con esos filtros'}
            detalle={
              listaVacia
                ? 'Toca el botón naranja para registrar el primero.'
                : 'Prueba quitando alguno o buscando otra cosa.'
            }
          />
        </div>
      ) : (
        grupos.map((grupo) => (
          <div key={grupo.fecha}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                margin: '20px 2px 8px',
                gap: 10,
              }}
            >
              <span className="rotulo">{fechaRelativa(grupo.fecha)}</span>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color:
                    grupo.subtotal >= 0
                      ? 'var(--color-accent-2-700)'
                      : 'var(--color-neutral-700)',
                  whiteSpace: 'nowrap',
                }}
              >
                {q(grupo.subtotal, { signo: true })}
              </span>
            </div>

            <Tarjeta>
              {grupo.movimientos.map((m, i) => (
                <FilaMovimiento
                  key={m.id}
                  movimiento={m}
                  categoria={m.categoria_id ? porCategoria.get(m.categoria_id) : undefined}
                  cuenta={m.cuenta_id ? porCuenta.get(m.cuenta_id) : undefined}
                  onClick={() => navegar(`/movimiento/${m.id}`)}
                  ultima={i === grupo.movimientos.length - 1}
                />
              ))}
            </Tarjeta>
          </div>
        ))
      )}

      {total > 0 ? (
        <div
          style={{
            marginTop: 20,
            textAlign: 'center',
            fontSize: 12,
            color: 'var(--color-neutral-600)',
          }}
        >
          {total} {total === 1 ? 'movimiento' : 'movimientos'}
        </div>
      ) : null}
    </div>
  );
}
