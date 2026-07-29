-- ═══════════════════════════════════════════════════════════════════════
-- Asistente de configuración inicial
--
-- Añade el teléfono al perfil y una bandera para saber si el usuario ya pasó
-- por el asistente que recoge nombre, correo y teléfono al entrar por
-- primera vez. Las cuentas ya existentes se marcan como completas para que
-- nadie que ya estaba usando la app se encuentre el asistente de sorpresa.
-- ═══════════════════════════════════════════════════════════════════════

alter table public.perfiles
  add column if not exists telefono text,
  add column if not exists onboarding_completo boolean not null default false;

update public.perfiles set onboarding_completo = true;
