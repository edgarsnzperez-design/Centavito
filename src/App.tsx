import { lazy, Suspense } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BarraPestanas } from './componentes/BarraPestanas';
import { obtenerPerfil } from './datos/repos';
import { useSesion } from './estado/sesion';
import { Ajustes } from './pantallas/Ajustes';
import { AsistenteInicial } from './pantallas/AsistenteInicial';
import { Atajos } from './pantallas/Atajos';
import { Entrar } from './pantallas/Entrar';
import {
  FormularioCategoria,
  FormularioCuenta,
  FormularioPerfil,
  ListaCategorias,
} from './pantallas/Formularios';
import { Inicio } from './pantallas/Inicio';
import { Movimientos } from './pantallas/Movimientos';
import { NuevoMovimiento } from './pantallas/NuevoMovimiento';
import { Presupuestos } from './pantallas/Presupuestos';
import { Reportes } from './pantallas/Reportes';

/**
 * Exportar arrastra SheetJS, que pesa más que el resto de la app junta. Se
 * carga solo cuando se entra a esa pantalla, así el arranque en el teléfono
 * no paga por una función que se usa una vez al mes.
 */
const Exportar = lazy(() =>
  import('./pantallas/Exportar').then((m) => ({ default: m.Exportar })),
);

/** Rutas que se muestran como hoja: sin barra de pestañas debajo. */
const HOJAS = ['/nuevo', '/movimiento/', '/cuentas/', '/categorias', '/perfil', '/atajos'];

export function App() {
  const { userId, cargando } = useSesion();
  const { pathname } = useLocation();
  const perfil = useLiveQuery(() => (userId ? obtenerPerfil(userId) : undefined), [userId]);

  if (cargando) return <Cargando />;
  if (userId === null) {
    return (
      <div className="app">
        <Entrar />
      </div>
    );
  }

  if (!perfil) return <Cargando />;
  if (!perfil.onboarding_completo) {
    return (
      <div className="app">
        <AsistenteInicial />
      </div>
    );
  }

  const esHoja = HOJAS.some((h) => pathname.startsWith(h));

  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/movimientos" element={<Movimientos />} />
        <Route path="/nuevo" element={<NuevoMovimiento />} />
        <Route path="/movimiento/:id" element={<NuevoMovimiento />} />
        <Route path="/presupuestos" element={<Presupuestos />} />
        <Route path="/reportes" element={<Reportes />} />
        <Route
          path="/exportar"
          element={
            <Suspense fallback={<Cargando />}>
              <Exportar />
            </Suspense>
          }
        />
        <Route path="/ajustes" element={<Ajustes />} />
        <Route path="/perfil" element={<FormularioPerfil />} />
        <Route path="/atajos" element={<Atajos />} />
        <Route path="/cuentas/:id" element={<FormularioCuenta />} />
        <Route path="/categorias" element={<ListaCategorias />} />
        <Route path="/categorias/:id" element={<FormularioCategoria />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {!esHoja ? <BarraPestanas /> : null}
    </div>
  );
}

function Cargando() {
  return (
    <div
      className="app"
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <div
        style={{
          fontFamily: 'var(--font-heading)',
          fontSize: 30,
          color: 'var(--color-accent)',
        }}
      >
        Centavo
      </div>
    </div>
  );
}
