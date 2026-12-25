-- Copias de respaldo que descarga el administrador.
create table public.copias (
  id       bigint generated always as identity primary key,
  completa boolean not null, -- false = sin las fotos de los comprobantes
  creado   timestamptz not null default now()
);
alter table public.copias enable row level security;
revoke all on public.copias from public, anon, authenticated;

-- Todos los datos en una sola consulta: así la copia es de un mismo instante.
create function public.admin_copia() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return jsonb_build_object('fecha', now(),
    'rifas',        coalesce((select jsonb_agg(to_jsonb(t) order by t.creado) from public.rifas t), '[]'),
    'metodos_pago', coalesce((select jsonb_agg(to_jsonb(t) order by t.orden) from public.metodos_pago t), '[]'),
    'clientes',     coalesce((select jsonb_agg(to_jsonb(t) order by t.nombre) from public.clientes t), '[]'),
    'boletos',      coalesce((select jsonb_agg(to_jsonb(t) order by t.rifa_id, t.numero) from public.boletos t), '[]'),
    'pagos',        coalesce((select jsonb_agg(to_jsonb(t) order by t.creado) from public.pagos t), '[]'),
    'pago_boletos', coalesce((select jsonb_agg(to_jsonb(t) order by t.pago_id, t.numero) from public.pago_boletos t), '[]'),
    'eventos',      coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from public.eventos t), '[]'));
end $$;

create function public.admin_copia_lista(p_completa boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  insert into public.copias (completa) values (p_completa);
end $$;

create function public.admin_ultima_copia() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return (select jsonb_build_object('datos', max(creado), 'completa', max(creado) filter (where completa)) from public.copias);
end $$;

revoke execute on function public.admin_copia(), public.admin_copia_lista(boolean), public.admin_ultima_copia() from public, anon, authenticated;
grant execute on function public.admin_copia(), public.admin_copia_lista(boolean), public.admin_ultima_copia() to authenticated;
