import { useState } from 'react';
import { BotonGrande } from '../componentes/Piezas';
import { supabase } from '../supabase/cliente';

/**
 * Entrar y registrarse.
 *
 * Se usa código de seis dígitos por correo, no enlace mágico. El enlace abre
 * el navegador por defecto del teléfono, que casi nunca es el contexto de la
 * PWA instalada: el usuario acaba con la sesión iniciada en un sitio y la app
 * en otro. El código se teclea dentro de la app y ese problema desaparece.
 *
 * Esta pantalla no existe en el documento de diseño, así que se construyó con
 * sus mismas piezas: fondo crema, título en Caprasimo, campo píldora y botón
 * terracota.
 */

type Paso = 'correo' | 'codigo';

export function Entrar() {
  const [paso, setPaso] = useState<Paso>('correo');
  const [correo, setCorreo] = useState('');
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim());

  const pedirCodigo = async () => {
    if (!supabase || !correoValido) return;
    setOcupado(true);
    setError(null);

    const { error: fallo } = await supabase.auth.signInWithOtp({
      email: correo.trim().toLowerCase(),
      options: { shouldCreateUser: true },
    });

    setOcupado(false);
    if (fallo) {
      setError(traducir(fallo.message));
      return;
    }
    setPaso('codigo');
  };

  const verificar = async () => {
    if (!supabase || codigo.trim().length < 6) return;
    setOcupado(true);
    setError(null);

    const { error: fallo } = await supabase.auth.verifyOtp({
      email: correo.trim().toLowerCase(),
      token: codigo.trim(),
      type: 'email',
    });

    setOcupado(false);
    if (fallo) {
      setError(traducir(fallo.message));
      return;
    }
    // El cambio de sesión lo recoge el proveedor y la app entra sola.
  };

  return (
    <div
      className="pantalla pantalla--suelta"
      style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
    >
      <div style={{ textAlign: 'center', marginBottom: 34 }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 999,
            background: 'var(--color-accent)',
            margin: '0 auto 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--font-heading)',
            fontSize: 30,
            color: 'var(--color-bg)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          Q
        </div>
        <h1 style={{ fontSize: 34, margin: 0 }}>Centavo</h1>
        <p
          style={{
            fontSize: 14,
            color: 'var(--color-neutral-700)',
            margin: '10px auto 0',
            maxWidth: 260,
            lineHeight: 1.5,
          }}
        >
          {paso === 'correo'
            ? 'Tus finanzas en quetzales, ordenadas y siempre a mano.'
            : `Te mandamos un código de seis dígitos a ${correo.trim().toLowerCase()}.`}
        </p>
      </div>

      {paso === 'correo' ? (
        <>
          <label className="rotulo" htmlFor="correo" style={{ display: 'block', marginBottom: 8 }}>
            Tu correo
          </label>
          <input
            id="correo"
            className="campo"
            type="email"
            inputMode="email"
            autoComplete="email"
            enterKeyHint="go"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void pedirCodigo();
            }}
            placeholder="tu@correo.com"
          />

          <div style={{ marginTop: 18 }}>
            <BotonGrande onClick={() => void pedirCodigo()} deshabilitado={!correoValido || ocupado}>
              {ocupado ? 'Enviando…' : 'Enviarme el código'}
            </BotonGrande>
          </div>

          <p
            style={{
              fontSize: 11.5,
              color: 'var(--color-neutral-600)',
              textAlign: 'center',
              marginTop: 18,
              lineHeight: 1.5,
            }}
          >
            Si es tu primera vez, con esto queda creada tu cuenta. No hay contraseña que recordar.
          </p>
        </>
      ) : (
        <>
          <label className="rotulo" htmlFor="codigo" style={{ display: 'block', marginBottom: 8 }}>
            Código
          </label>
          <input
            id="codigo"
            className="campo"
            inputMode="numeric"
            autoComplete="one-time-code"
            enterKeyHint="go"
            maxLength={6}
            autoFocus
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void verificar();
            }}
            placeholder="000000"
            style={{
              textAlign: 'center',
              fontSize: 26,
              letterSpacing: '.35em',
              fontFamily: 'var(--font-heading)',
            }}
          />

          <div style={{ marginTop: 18 }}>
            <BotonGrande
              onClick={() => void verificar()}
              deshabilitado={codigo.length < 6 || ocupado}
            >
              {ocupado ? 'Comprobando…' : 'Entrar'}
            </BotonGrande>
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <BotonGrande
              tipo="secundario"
              onClick={() => {
                setPaso('correo');
                setCodigo('');
                setError(null);
              }}
            >
              Cambiar correo
            </BotonGrande>
            <BotonGrande tipo="secundario" onClick={() => void pedirCodigo()} deshabilitado={ocupado}>
              Reenviar
            </BotonGrande>
          </div>
        </>
      )}

      {error !== null ? (
        <div
          role="alert"
          style={{
            marginTop: 18,
            background: 'var(--color-accent-200)',
            color: 'var(--color-accent-900)',
            borderRadius: 'var(--radius-lg)',
            padding: '13px 16px',
            fontSize: 12.5,
            lineHeight: 1.45,
          }}
        >
          {error}
        </div>
      ) : null}
    </div>
  );
}

/** Los mensajes de Supabase vienen en inglés; los más comunes se traducen. */
function traducir(mensaje: string): string {
  const m = mensaje.toLowerCase();
  if (m.includes('invalid') && m.includes('token')) return 'Ese código no es válido o ya caducó.';
  if (m.includes('expired')) return 'El código caducó. Pide uno nuevo.';
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Demasiados intentos seguidos. Espera un minuto y vuelve a probar.';
  if (m.includes('invalid') && m.includes('email')) return 'Ese correo no parece válido.';
  if (m.includes('failed to fetch') || m.includes('network'))
    return 'No hay conexión con el servidor. Revisa tu internet.';
  return mensaje;
}
