-- Número del permiso de CONALOT. Vacío = no se muestra nada.
alter table public.rifas add column permiso text not null default '' check (length(permiso) <= 60);

-- Se envuelven las dos funciones que ya existían, sin repetir su contenido.
alter function public.admin_guardar_rifa(jsonb) set schema privado;
alter function privado.admin_guardar_rifa(jsonb) rename to guardar_rifa;
create function public.admin_guardar_rifa(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform privado.exigir_admin();
  v_id := privado.guardar_rifa(p);
  if p ? 'permiso' then update public.rifas set permiso = trim(coalesce(p->>'permiso', '')) where id = v_id; end if;
  return v_id;
end $$;

alter function public.recibo(uuid) set schema privado;
create function public.recibo(p_pago uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select privado.recibo(p_pago) || jsonb_build_object('permiso', r.permiso)
  from public.pagos p join public.rifas r on r.id = p.rifa_id where p.id = p_pago;
$$;

revoke execute on function public.admin_guardar_rifa(jsonb), public.recibo(uuid), privado.guardar_rifa(jsonb), privado.recibo(uuid) from public, anon, authenticated;
grant execute on function public.admin_guardar_rifa(jsonb) to authenticated;
grant execute on function public.recibo(uuid) to anon, authenticated;
