import { useEffect, useState } from 'react';
import { BotonGrande } from '../componentes/Piezas';
import { actualizarPerfil } from '../datos/repos';
import { usePerfil } from '../estado/datos';
import { useSesion, useUsuarioId } from '../estado/sesion';

/**
 * Asistente de configuración inicial.
 *
 * Se muestra una sola vez, justo después de que existe el perfil y antes de
 * entrar al resto de la app: pide nombre, correo y teléfono para dejar la
 * cuenta lista. Al guardar marca `onboarding_completo`, así que en la
 * siguiente visita ya no vuelve a aparecer.
 */
export function AsistenteInicial() {
  const userId = useUsuarioId();
  const { correo: correoSesion, esLocal } = useSesion();
  const perfil = usePerfil();

  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState(correoSesion ?? '');
  const [telefono, setTelefono] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    if (!perfil || cargado) return;
    setNombre(perfil.nombre);
    setCorreo(perfil.correo || correoSesion || '');
    setTelefono(perfil.telefono ?? '');
    setCargado(true);
  }, [perfil, cargado, correoSesion]);

  const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim());
  const listo = nombre.trim().length > 0 && correoValido && !guardando;

  const continuar = async () => {
    if (!listo) return;
    setGuardando(true);
    await actualizarPerfil(userId, {
      nombre: nombre.trim(),
      correo: correo.trim().toLowerCase(),
      telefono: telefono.trim() || null,
      onboarding_completo: true,
    });
  };

  return (
    <div
      className="pantalla pantalla--suelta"
      style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
    >
      <div style={{ textAlign: 'center', marginBottom: 30 }}>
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
        <h1 style={{ fontSize: 30, margin: 0 }}>Vamos a configurarte</h1>
        <p
          style={{
            fontSize: 14,
            color: 'var(--color-neutral-700)',
            margin: '10px auto 0',
            maxWidth: 280,
            lineHeight: 1.5,
          }}
        >
          Unos datos básicos para dejar lista tu cuenta antes de empezar.
        </p>
      </div>

      <label className="rotulo" htmlFor="asistente-nombre" style={{ display: 'block', marginBottom: 8 }}>
        Nombre
      </label>
      <input
        id="asistente-nombre"
        className="campo"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ana"
        autoComplete="given-name"
        style={{ marginBottom: 16 }}
      />

      <label className="rotulo" htmlFor="asistente-correo" style={{ display: 'block', marginBottom: 8 }}>
        Correo
      </label>
      <input
        id="asistente-correo"
        className="campo"
        type="email"
        inputMode="email"
        value={correo}
        onChange={(e) => setCorreo(e.target.value)}
        placeholder="tu@correo.com"
        autoComplete="email"
        disabled={!esLocal && correoSesion !== null}
        style={{ marginBottom: 16 }}
      />

      <label className="rotulo" htmlFor="asistente-telefono" style={{ display: 'block', marginBottom: 8 }}>
        Teléfono <span style={{ fontWeight: 400 }}>(opcional)</span>
      </label>
      <input
        id="asistente-telefono"
        className="campo"
        type="tel"
        inputMode="tel"
        value={telefono ?? ''}
        onChange={(e) => setTelefono(e.target.value)}
        placeholder="5555 5555"
        autoComplete="tel"
        enterKeyHint="go"
        onKeyDown={(e) => {
          if (e.key === 'Enter') void continuar();
        }}
      />

      <div style={{ marginTop: 24 }}>
        <BotonGrande onClick={() => void continuar()} deshabilitado={!listo}>
          {guardando ? 'Guardando…' : 'Empezar'}
        </BotonGrande>
      </div>
    </div>
  );
}
