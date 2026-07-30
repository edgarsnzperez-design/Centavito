-- ═══════════════════════════════════════════════════════════════════════
-- Centavo — límite de uso por llave de atajo
--
-- Pégalo en el editor SQL de Supabase después de 0002_atajos.sql.
-- Es idempotente: se puede volver a ejecutar sin romper nada.
--
-- El problema: una llave filtrada permite insertar movimientos sin freno.
-- Revocarla es la defensa de verdad, pero mientras el usuario se entera,
-- alguien podría llenarle la cuenta de basura o inflar la factura de la
-- base. Un tope generoso corta eso sin estorbar a nadie que la use como se
-- espera.
--
-- El contador vive aquí y no en la función de Vercel a propósito: cada
-- petición puede caer en una instancia distinta, así que un contador en
-- memoria no contaría nada. Además ya hay una consulta por petición para
-- resolver la llave, de modo que esto no añade ni un viaje más.
-- ═══════════════════════════════════════════════════════════════════════

alter table public.llaves_atajo
  add column if not exists ventana_hora_inicia_en timestamptz not null default now(),
  add column if not exists usos_hora              integer     not null default 0,
  add column if not exists ventana_dia_inicia_en  timestamptz not null default now(),
  add column if not exists usos_dia               integer     not null default 0;

-- ═══════════════════════════════════════════════════════════════════════
-- Resolver la llave y consumir una unidad de cuota, en un solo paso
--
-- Va todo en una función con `for update` porque leer el contador, decidir
-- y escribirlo desde la función de Vercel serían tres pasos separados: dos
-- peticiones a la vez leerían el mismo valor y el límite se saltaría solo.
--
-- Devuelve cero filas si el token no existe o está revocado. La función de
-- Vercel no distingue entre esos dos casos a propósito: contestar «existe
-- pero está revocado» confirmaría que el token fue válido alguna vez.
-- ═══════════════════════════════════════════════════════════════════════

create or replace function public.consumir_llave_atajo(
  p_hash        text,
  p_limite_hora integer,
  p_limite_dia  integer
)
returns table (
  llave_id        uuid,
  usuario         uuid,
  permitido       boolean,
  motivo          text,
  espera_segundos integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  l     public.llaves_atajo%rowtype;
  ahora timestamptz := now();
begin
  select * into l
    from public.llaves_atajo
   where hash = p_hash
     and revocado_en is null
   for update;

  if not found then
    return;
  end if;

  -- Ventanas caducadas: se reinician antes de decidir nada.
  if ahora - l.ventana_hora_inicia_en >= interval '1 hour' then
    l.ventana_hora_inicia_en := ahora;
    l.usos_hora := 0;
  end if;

  if ahora - l.ventana_dia_inicia_en >= interval '1 day' then
    l.ventana_dia_inicia_en := ahora;
    l.usos_dia := 0;
  end if;

  -- Se comprueba ANTES de sumar. Si sumara igual, un cliente que insiste
  -- mantendría el contador por las nubes y la ventana no serviría de nada:
  -- el bloqueo se alargaría solo por seguir intentándolo.
  if l.usos_hora >= p_limite_hora or l.usos_dia >= p_limite_dia then
    update public.llaves_atajo
       set ventana_hora_inicia_en = l.ventana_hora_inicia_en,
           usos_hora              = l.usos_hora,
           ventana_dia_inicia_en  = l.ventana_dia_inicia_en,
           usos_dia               = l.usos_dia
     where id = l.id;

    if l.usos_hora >= p_limite_hora then
      return query select
        l.id, l.user_id, false, 'hora'::text,
        ceil(extract(epoch from
          (l.ventana_hora_inicia_en + interval '1 hour' - ahora)))::integer;
    else
      return query select
        l.id, l.user_id, false, 'dia'::text,
        ceil(extract(epoch from
          (l.ventana_dia_inicia_en + interval '1 day' - ahora)))::integer;
    end if;
    return;
  end if;

  update public.llaves_atajo
     set ventana_hora_inicia_en = l.ventana_hora_inicia_en,
         usos_hora              = l.usos_hora + 1,
         ventana_dia_inicia_en  = l.ventana_dia_inicia_en,
         usos_dia               = l.usos_dia + 1,
         ultimo_uso_en          = ahora
   where id = l.id;

  return query select l.id, l.user_id, true, null::text, 0;
end $$;

-- `security definer` significa que corre con los permisos del dueño, así
-- que hay que cerrarla: solo la service_role, que es quien la llama desde
-- api/atajo.ts. Sin esto, cualquiera con la clave anónima podría usarla
-- para probar hashes a ciegas.
revoke all on function public.consumir_llave_atajo(text, integer, integer)
  from public, anon, authenticated;

grant execute on function public.consumir_llave_atajo(text, integer, integer)
  to service_role;
