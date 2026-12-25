-- RIFAS · esquema completo
-- Regla de oro: nadie escribe en las tablas directamente. Todo cambio pasa por
-- las funciones de este archivo, que validan quién es y qué puede hacer.

-- ───────────────────────── Tablas ─────────────────────────

create table public.clientes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid unique references auth.users(id) on delete set null, -- null = cliente atendido desde el panel
  nombre     text not null check (length(trim(nombre)) between 2 and 80),
  telefono   text not null default '',
  cedula     text not null default '',
  correo     text not null default '',
  creado     timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creado  timestamptz not null default now()
);

create table public.rifas (
  id             uuid primary key default gen_random_uuid(),
  titulo         text not null check (length(trim(titulo)) between 3 and 80),
  premio         text not null,
  descripcion    text not null default '',
  total          int  not null check (total between 10 and 10000),
  precio         numeric(12,2) not null check (precio > 0),
  abono_minimo   numeric(12,2) not null default 1 check (abono_minimo > 0),
  tasa_bs        numeric(14,4) check (tasa_bs > 0),
  horas_apartado int  not null default 24 check (horas_apartado between 1 and 720),
  max_por_cliente int not null default 20 check (max_por_cliente > 0),
  fecha_sorteo   timestamptz,
  loteria        text not null default '',
  whatsapp       text not null default '',
  estado         text not null default 'borrador' check (estado in ('borrador','activa','cerrada','sorteada')),
  ganador        int,
  creado         timestamptz not null default now()
);
-- Solo una rifa puede estar a la venta a la vez.
create unique index una_rifa_activa on public.rifas ((true)) where estado = 'activa';

create table public.metodos_pago (
  id      uuid primary key default gen_random_uuid(),
  nombre  text not null,
  detalle text not null default '',
  activo  boolean not null default true,
  orden   int not null default 0
);

-- Existe una fila solo si el número está tomado. La clave primaria
-- (rifa, número) es lo que impide venderlo dos veces.
create table public.boletos (
  rifa_id    uuid not null references public.rifas(id) on delete restrict,
  numero     int  not null check (numero >= 0),
  cliente_id uuid not null references public.clientes(id) on delete restrict,
  precio     numeric(12,2) not null,
  abonado    numeric(12,2) not null default 0 check (abonado >= 0 and abonado <= precio),
  vence      timestamptz,             -- null = ya no vence (tiene pago aprobado o en revisión)
  origen     text not null default 'web' check (origen in ('web','panel')),
  creado     timestamptz not null default now(),
  primary key (rifa_id, numero)
);
create index on public.boletos (cliente_id);

create table public.pagos (
  id          uuid primary key default gen_random_uuid(),
  rifa_id     uuid not null references public.rifas(id) on delete restrict,
  cliente_id  uuid not null references public.clientes(id) on delete restrict,
  monto       numeric(12,2) not null check (monto > 0),
  metodo      text not null,
  referencia  text not null default '',
  comprobante text,
  estado      text not null default 'pendiente' check (estado in ('pendiente','aprobado','rechazado')),
  motivo      text not null default '',
  origen      text not null default 'web' check (origen in ('web','panel')),
  creado      timestamptz not null default now(),
  revisado    timestamptz,
  revisado_por uuid,
  recibo      bigint unique           -- se numera al aprobarse
);
create index on public.pagos (rifa_id, estado, creado desc);
create index on public.pagos (cliente_id);

-- Cuánto de cada pago corresponde a cada número.
create table public.pago_boletos (
  pago_id uuid not null references public.pagos(id) on delete cascade,
  numero  int not null,
  monto   numeric(12,2) not null check (monto > 0),
  primary key (pago_id, numero)
);

-- Bandeja del administrador.
create table public.eventos (
  id      bigint generated always as identity primary key,
  rifa_id uuid references public.rifas(id) on delete cascade,
  tipo    text not null,
  texto   text not null,
  leido   boolean not null default false,
  creado  timestamptz not null default now()
);
create index on public.eventos (rifa_id, id desc);

-- RLS activo y sin políticas: la API no puede leer ni escribir tablas directamente.
alter table public.clientes     enable row level security;
alter table public.admins       enable row level security;
alter table public.rifas        enable row level security;
alter table public.metodos_pago enable row level security;
alter table public.boletos      enable row level security;
alter table public.pagos        enable row level security;
alter table public.pago_boletos enable row level security;
alter table public.eventos      enable row level security;

-- ───────────────────────── Ayudantes (privados) ─────────────────────────

create schema if not exists privado;
create sequence privado.recibos;

create function privado.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create function privado.exigir_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.es_admin() then raise exception 'Solo el administrador puede hacer esto.'; end if;
end $$;

create function privado.mi_cliente() returns public.clientes
language plpgsql stable security definer set search_path = '' as $$
declare c public.clientes;
begin
  select * into c from public.clientes where user_id = auth.uid();
  if c.id is null then raise exception 'Inicia sesión para continuar.'; end if;
  return c;
end $$;

create function privado.fmt(p_rifa uuid, p_numero int) returns text
language sql stable security definer set search_path = '' as $$
  select lpad(p_numero::text, length((total - 1)::text), '0') from public.rifas where id = p_rifa;
$$;

create function privado.lista(p_rifa uuid, p_numeros int[]) returns text
language sql stable security definer set search_path = '' as $$
  select string_agg(privado.fmt(p_rifa, n), ', ' order by n) from unnest(p_numeros) n;
$$;

create function privado.evento(p_rifa uuid, p_tipo text, p_texto text) returns void
language sql security definer set search_path = '' as $$
  insert into public.eventos (rifa_id, tipo, texto) values (p_rifa, p_tipo, p_texto);
$$;

-- Dinero en revisión para un número.
create function privado.en_revision(p_rifa uuid, p_numero int) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(pb.monto), 0) from public.pago_boletos pb
  join public.pagos p on p.id = pb.pago_id
  where p.rifa_id = p_rifa and pb.numero = p_numero and p.estado = 'pendiente';
$$;

-- Devuelve a la venta los apartados que se vencieron sin pagar.
create function privado.liberar_vencidos(p_rifa uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v int[];
begin
  with b as (
    delete from public.boletos
    where rifa_id = p_rifa and vence < now() and abonado = 0
      and exists (select 1 from public.rifas where id = p_rifa and estado <> 'sorteada')
    returning numero
  ) select array_agg(numero) into v from b;
  if v is not null then
    perform privado.evento(p_rifa, 'vencido', 'Se venció el apartado y volvieron a la venta: ' || privado.lista(p_rifa, v));
  end if;
end $$;

-- Reserva números de forma atómica: o todos, o ninguno.
create function privado.tomar(p_rifa public.rifas, p_cliente uuid, p_numeros int[], p_origen text, p_vence timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare v_nums int[]; v_ok int[]; v_mal int[];
begin
  select array_agg(distinct n order by n) into v_nums from unnest(p_numeros) n where n is not null;
  if v_nums is null then raise exception 'Elige al menos un número.'; end if;
  if cardinality(v_nums) > 200 then raise exception 'Máximo 200 números por operación.'; end if;
  if v_nums[1] < 0 or v_nums[cardinality(v_nums)] >= p_rifa.total then
    raise exception 'Hay un número fuera del rango de la rifa.';
  end if;
  with i as (
    insert into public.boletos (rifa_id, numero, cliente_id, precio, origen, vence)
    select p_rifa.id, n, p_cliente, p_rifa.precio, p_origen, p_vence from unnest(v_nums) n order by n
    on conflict do nothing returning numero
  ) select coalesce(array_agg(numero), '{}') into v_ok from i;
  if cardinality(v_ok) < cardinality(v_nums) then
    select array_agg(n) into v_mal from unnest(v_nums) n where n <> all (v_ok);
    raise exception 'Ya no está disponible: %. Elige otro.', privado.lista(p_rifa.id, v_mal);
  end if;
end $$;

-- Reparte un monto entre números, llenando cada uno en orden.
create function privado.repartir(p_pago uuid, p_rifa uuid, p_numeros int[], p_monto numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_resta numeric := p_monto; v_toca numeric;
begin
  for r in
    select b.numero, b.precio - b.abonado - privado.en_revision(p_rifa, b.numero) as saldo
    from public.boletos b where b.rifa_id = p_rifa and b.numero = any (p_numeros) order by b.numero
  loop
    v_toca := least(v_resta, greatest(r.saldo, 0));
    if v_toca > 0 then
      insert into public.pago_boletos (pago_id, numero, monto) values (p_pago, r.numero, v_toca);
      v_resta := v_resta - v_toca;
    end if;
  end loop;
  if v_resta > 0 then
    raise exception 'El monto supera lo que falta por pagar (sobran %).', v_resta;
  end if;
end $$;

create function privado.aplicar(p_pago uuid) returns void
language sql security definer set search_path = '' as $$
  update public.boletos b set abonado = b.abonado + pb.monto, vence = null
  from public.pago_boletos pb join public.pagos p on p.id = pb.pago_id
  where p.id = p_pago and b.rifa_id = p.rifa_id and b.numero = pb.numero;
  update public.pagos set recibo = nextval('privado.recibos') where id = p_pago;
$$;

-- Alta automática del cliente cuando se registra en la web.
create function privado.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_nombre text := left(trim(coalesce(new.raw_user_meta_data->>'nombre', '')), 80);
begin
  if length(v_nombre) < 2 then v_nombre := 'Cliente'; end if;
  insert into public.clientes (user_id, nombre, telefono, cedula, correo) values (
    new.id, v_nombre,
    left(coalesce(new.raw_user_meta_data->>'telefono', ''), 30),
    left(coalesce(new.raw_user_meta_data->>'cedula', ''), 20),
    coalesce(new.email, ''));
  perform privado.evento((select id from public.rifas where estado = 'activa'), 'registro', v_nombre || ' se registró en la página');
  return new;
end $$;
create trigger al_registrarse after insert on auth.users
  for each row execute function privado.nuevo_usuario();

-- ───────────────────────── Público ─────────────────────────

create function public.rifa_actual() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.rifas;
begin
  select * into r from public.rifas where estado <> 'borrador'
  order by (estado = 'activa') desc, creado desc limit 1;
  if r.id is null then return null; end if;
  perform privado.liberar_vencidos(r.id);
  return to_jsonb(r) || jsonb_build_object(
    'tomados', (select count(*) from public.boletos where rifa_id = r.id));
end $$;

-- [número, estado, es_mío]. Nunca dice de quién es un número ajeno.
create function public.numeros_tomados(p_rifa uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_yo uuid;
begin
  if not exists (select 1 from public.rifas where id = p_rifa and estado <> 'borrador') and not privado.es_admin() then
    return '[]'::jsonb;
  end if;
  perform privado.liberar_vencidos(p_rifa);
  select id into v_yo from public.clientes where user_id = auth.uid();
  return coalesce((select jsonb_agg(jsonb_build_array(numero, abonado >= precio, coalesce(cliente_id = v_yo, false)) order by numero)
    from public.boletos where rifa_id = p_rifa), '[]'::jsonb);
end $$;

-- ───────────────────────── Cliente ─────────────────────────

create function public.mi_perfil() returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(c) || jsonb_build_object('es_admin', privado.es_admin())
  from public.clientes c where user_id = auth.uid();
$$;

create function public.guardar_perfil(p_nombre text, p_telefono text, p_cedula text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.clientes := privado.mi_cliente();
begin
  update public.clientes set nombre = trim(p_nombre), telefono = left(trim(p_telefono), 30), cedula = left(trim(p_cedula), 20)
  where id = c.id;
end $$;

create function public.metodos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para continuar.'; end if;
  return coalesce((select jsonb_agg(to_jsonb(m) order by orden, nombre) from public.metodos_pago m where activo), '[]'::jsonb);
end $$;

create function public.apartar(p_rifa uuid, p_numeros int[]) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.clientes := privado.mi_cliente(); r public.rifas; v_tiene int;
begin
  select * into r from public.rifas where id = p_rifa for share;
  if r.id is null or r.estado <> 'activa' then raise exception 'Esta rifa no está a la venta.'; end if;
  perform 1 from public.clientes where id = c.id for update; -- evita saltarse el límite con dos pestañas
  perform privado.liberar_vencidos(r.id);
  select count(*) into v_tiene from public.boletos where rifa_id = r.id and cliente_id = c.id;
  if v_tiene + coalesce(cardinality(p_numeros), 0) > r.max_por_cliente then
    raise exception 'El máximo es de % números por persona y ya tienes %.', r.max_por_cliente, v_tiene;
  end if;
  perform privado.tomar(r, c.id, p_numeros, 'web', now() + make_interval(hours => r.horas_apartado));
  perform privado.evento(r.id, 'apartado', c.nombre || ' apartó ' || privado.lista(r.id, p_numeros));
end $$;

create function public.soltar(p_rifa uuid, p_numero int) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.clientes := privado.mi_cliente(); b public.boletos;
begin
  select * into b from public.boletos where rifa_id = p_rifa and numero = p_numero and cliente_id = c.id for update;
  if b.numero is null then raise exception 'Ese número no es tuyo.'; end if;
  if b.abonado > 0 or privado.en_revision(p_rifa, p_numero) > 0 then
    raise exception 'Ese número ya tiene un pago. Escríbele al organizador.';
  end if;
  delete from public.boletos where rifa_id = p_rifa and numero = p_numero;
  perform privado.evento(p_rifa, 'soltado', c.nombre || ' soltó el ' || privado.fmt(p_rifa, p_numero));
end $$;

create function public.mis_boletos() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.clientes := privado.mi_cliente(); v uuid;
begin
  for v in select distinct rifa_id from public.boletos where cliente_id = c.id loop
    perform privado.liberar_vencidos(v);
  end loop;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'rifa_id', b.rifa_id, 'numero', b.numero, 'precio', b.precio, 'abonado', b.abonado,
      'en_revision', privado.en_revision(b.rifa_id, b.numero), 'vence', b.vence, 'creado', b.creado,
      'rifa', r.titulo, 'total', r.total, 'rifa_estado', r.estado, 'ganador', r.ganador)
      order by r.creado desc, b.numero)
    from public.boletos b join public.rifas r on r.id = b.rifa_id where b.cliente_id = c.id), '[]'::jsonb);
end $$;

create function public.mis_pagos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.clientes := privado.mi_cliente();
begin
  return coalesce((select jsonb_agg(to_jsonb(p) - 'revisado_por' || jsonb_build_object('total', r.total,
      'numeros', (select jsonb_agg(numero order by numero) from public.pago_boletos where pago_id = p.id)) order by p.creado desc)
    from public.pagos p join public.rifas r on r.id = p.rifa_id where p.cliente_id = c.id), '[]'::jsonb);
end $$;

create function public.reportar_pago(p_rifa uuid, p_numeros int[], p_monto numeric, p_metodo text, p_referencia text, p_comprobante text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c public.clientes := privado.mi_cliente(); r public.rifas; v_id uuid; v_nums int[]; v_saldo numeric; v_monto numeric := round(p_monto, 2);
begin
  select * into r from public.rifas where id = p_rifa for share;
  if r.id is null or r.estado not in ('activa','cerrada') then raise exception 'Esta rifa ya no recibe pagos.'; end if;
  perform privado.liberar_vencidos(r.id);
  select array_agg(distinct n) into v_nums from unnest(p_numeros) n where n is not null;
  if v_nums is null then raise exception 'Elige qué números vas a pagar.'; end if;
  perform 1 from public.boletos where rifa_id = r.id and numero = any (v_nums) order by numero for update;
  if (select count(*) from public.boletos where rifa_id = r.id and cliente_id = c.id and numero = any (v_nums)) <> cardinality(v_nums) then
    raise exception 'Uno de esos números ya no está a tu nombre. Actualiza la página.';
  end if;
  select sum(precio - abonado - privado.en_revision(r.id, numero)) into v_saldo
  from public.boletos where rifa_id = r.id and numero = any (v_nums);
  if v_monto is null or v_monto <= 0 then raise exception 'Escribe el monto que pagaste.'; end if;
  if v_monto < least(r.abono_minimo, v_saldo) then raise exception 'El abono mínimo es de %.', r.abono_minimo; end if;
  if length(trim(coalesce(p_metodo, ''))) = 0 then raise exception 'Elige el método de pago.'; end if;
  if length(trim(coalesce(p_comprobante, ''))) = 0 then raise exception 'Adjunta el comprobante.'; end if;
  if p_comprobante not like auth.uid()::text || '/%' then raise exception 'El comprobante no es válido.'; end if;
  insert into public.pagos (rifa_id, cliente_id, monto, metodo, referencia, comprobante)
  values (r.id, c.id, v_monto, left(p_metodo, 60), left(trim(coalesce(p_referencia, '')), 60), p_comprobante) returning id into v_id;
  -- Se reparte antes de contarlo como "en revisión": las filas recién creadas no afectan los números siguientes.
  perform privado.repartir(v_id, r.id, v_nums, v_monto);
  update public.boletos b set vence = null from public.pago_boletos pb
  where pb.pago_id = v_id and b.rifa_id = r.id and b.numero = pb.numero;
  perform privado.evento(r.id, 'pago', c.nombre || ' reportó un pago de ' || v_monto || ' por ' ||
    privado.lista(r.id, array(select numero from public.pago_boletos where pago_id = v_id)));
  return v_id;
end $$;

-- Recibo de un pago aprobado. Lo abre cualquiera que tenga el enlace (el QR del recibo),
-- por eso no lleva teléfono, cédula ni referencia. El saldo es el que quedó con ese pago.
create function public.recibo(p_pago uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'recibo', p.recibo, 'monto', p.monto, 'metodo', p.metodo, 'fecha', p.revisado, 'nombre', c.nombre,
    'rifa', r.titulo, 'premio', r.premio, 'total', r.total, 'fecha_sorteo', r.fecha_sorteo, 'loteria', r.loteria,
    'numeros', (select jsonb_agg(jsonb_build_object('numero', pb.numero, 'monto', pb.monto, 'vigente', b.numero is not null,
        'saldo', b.precio - (select sum(x.monto) from public.pago_boletos x join public.pagos q on q.id = x.pago_id
          where q.rifa_id = p.rifa_id and q.cliente_id = p.cliente_id and x.numero = pb.numero
            and q.estado = 'aprobado' and q.recibo <= p.recibo and q.creado >= b.creado)) order by pb.numero)
      from public.pago_boletos pb
      left join public.boletos b on b.rifa_id = p.rifa_id and b.numero = pb.numero and b.cliente_id = p.cliente_id and b.creado <= p.creado
      where pb.pago_id = p.id))
  from public.pagos p join public.rifas r on r.id = p.rifa_id join public.clientes c on c.id = p.cliente_id
  where p.id = p_pago and p.estado = 'aprobado';
$$;

-- ───────────────────────── Administrador ─────────────────────────

create function public.admin_rifas() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object(
      'tomados', (select count(*) from public.boletos where rifa_id = r.id)) order by (estado = 'activa') desc, creado desc)
    from public.rifas r), '[]'::jsonb);
end $$;

create function public.admin_guardar_rifa(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; v_total int := (p->>'total')::int; v_antes public.rifas;
begin
  perform privado.exigir_admin();
  if p->>'estado' = 'sorteada' then raise exception 'Para cerrar con ganador usa "Registrar ganador".'; end if;
  if p->>'estado' = 'activa' and exists (select 1 from public.rifas where estado = 'activa' and id is distinct from v_id) then
    raise exception 'Ya hay otra rifa a la venta. Ciérrala primero.';
  end if;
  if v_id is null then
    insert into public.rifas (titulo, premio, total, precio) values (p->>'titulo', p->>'premio', v_total, (p->>'precio')::numeric)
    returning id into v_id;
  else
    select * into v_antes from public.rifas where id = v_id for update;
    if v_antes.id is null then raise exception 'La rifa no existe.'; end if;
    if v_antes.estado = 'sorteada' then raise exception 'La rifa ya fue sorteada y no se puede editar.'; end if;
    if v_total <> v_antes.total and exists (select 1 from public.boletos where rifa_id = v_id) then
      raise exception 'No puedes cambiar la cantidad de números: ya hay boletos tomados.';
    end if;
  end if;
  update public.rifas set
    titulo = trim(p->>'titulo'), premio = coalesce(p->>'premio', ''), descripcion = coalesce(p->>'descripcion', ''),
    total = v_total, precio = (p->>'precio')::numeric, abono_minimo = (p->>'abono_minimo')::numeric,
    tasa_bs = nullif(p->>'tasa_bs', '')::numeric, horas_apartado = (p->>'horas_apartado')::int,
    max_por_cliente = (p->>'max_por_cliente')::int, fecha_sorteo = nullif(p->>'fecha_sorteo', '')::timestamptz,
    loteria = coalesce(p->>'loteria', ''), whatsapp = regexp_replace(coalesce(p->>'whatsapp', ''), '\D', '', 'g'),
    estado = coalesce(p->>'estado', 'borrador')
  where id = v_id;
  return v_id;
end $$;

create function public.admin_resumen(p_rifa uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_total int; v jsonb;
begin
  perform privado.exigir_admin();
  perform privado.liberar_vencidos(p_rifa);
  select total into v_total from public.rifas where id = p_rifa;
  select jsonb_build_object(
    'total', v_total, 'disponibles', v_total - count(*),
    'pagados', count(*) filter (where abonado >= precio),
    'abonados', count(*) filter (where abonado > 0 and abonado < precio),
    'apartados', count(*) filter (where abonado = 0),
    'por_cobrar', coalesce(sum(precio - abonado), 0)) into v
  from public.boletos where rifa_id = p_rifa;
  return v || jsonb_build_object(
    'cobrado', (select coalesce(sum(monto), 0) from public.pagos where rifa_id = p_rifa and estado = 'aprobado'),
    'en_revision', (select coalesce(sum(monto), 0) from public.pagos where rifa_id = p_rifa and estado = 'pendiente'),
    'pagos_pendientes', (select count(*) from public.pagos where rifa_id = p_rifa and estado = 'pendiente'),
    'sin_leer', (select count(*) from public.eventos where rifa_id = p_rifa and not leido),
    'por_metodo', coalesce((select jsonb_agg(x) from (
        select metodo, sum(monto) monto, count(*) pagos from public.pagos
        where rifa_id = p_rifa and estado = 'aprobado' group by metodo order by 2 desc) x), '[]'::jsonb),
    'por_dia', coalesce((select jsonb_agg(x) from (
        select to_char(revisado at time zone 'America/Caracas', 'YYYY-MM-DD') dia, sum(monto) monto from public.pagos
        where rifa_id = p_rifa and estado = 'aprobado' group by 1 order by 1 desc limit 30) x), '[]'::jsonb));
end $$;

create function public.admin_boletos(p_rifa uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  perform privado.liberar_vencidos(p_rifa);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'numero', b.numero, 'precio', b.precio, 'abonado', b.abonado, 'vence', b.vence, 'origen', b.origen, 'creado', b.creado,
      'en_revision', privado.en_revision(p_rifa, b.numero),
      'cliente_id', c.id, 'nombre', c.nombre, 'telefono', c.telefono, 'cedula', c.cedula) order by b.numero)
    from public.boletos b join public.clientes c on c.id = b.cliente_id where b.rifa_id = p_rifa), '[]'::jsonb);
end $$;

create function public.admin_pagos(p_rifa uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return coalesce((select jsonb_agg(to_jsonb(p) || jsonb_build_object(
      'nombre', c.nombre, 'telefono', c.telefono, 'cedula', c.cedula,
      'numeros', (select jsonb_agg(numero order by numero) from public.pago_boletos where pago_id = p.id))
      order by (p.estado = 'pendiente') desc, p.creado desc)
    from public.pagos p join public.clientes c on c.id = p.cliente_id where p.rifa_id = p_rifa), '[]'::jsonb);
end $$;

create function public.admin_revisar_pago(p_pago uuid, p_aprobar boolean, p_motivo text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare p public.pagos; v_horas int;
begin
  perform privado.exigir_admin();
  select * into p from public.pagos where id = p_pago for update;
  if p.id is null then raise exception 'El pago no existe.'; end if;
  if p.estado <> 'pendiente' then raise exception 'Este pago ya fue revisado.'; end if;
  if not p_aprobar and length(trim(coalesce(p_motivo, ''))) = 0 then raise exception 'Escribe el motivo del rechazo.'; end if;
  update public.pagos set estado = case when p_aprobar then 'aprobado' else 'rechazado' end,
    motivo = trim(coalesce(p_motivo, '')), revisado = now(), revisado_por = auth.uid() where id = p.id;
  if p_aprobar then
    perform privado.aplicar(p.id);
  else
    -- El cliente recupera el plazo completo para volver a pagar.
    select horas_apartado into v_horas from public.rifas where id = p.rifa_id;
    update public.boletos b set vence = now() + make_interval(hours => v_horas)
    from public.pago_boletos pb
    where pb.pago_id = p.id and b.rifa_id = p.rifa_id and b.numero = pb.numero
      and b.abonado = 0 and privado.en_revision(p.rifa_id, b.numero) = 0;
  end if;
end $$;

-- Venta directa a quien no compra por la página.
create function public.admin_vender(p_rifa uuid, p_numeros int[], p_cliente uuid, p_nombre text, p_telefono text, p_cedula text,
  p_monto numeric, p_metodo text, p_referencia text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.rifas; v_c uuid := p_cliente; v_pago uuid; v_nombre text;
begin
  perform privado.exigir_admin();
  select * into r from public.rifas where id = p_rifa for share;
  if r.id is null or r.estado <> 'activa' then raise exception 'Esta rifa no está a la venta.'; end if;
  perform privado.liberar_vencidos(r.id);
  if v_c is null then
    insert into public.clientes (nombre, telefono, cedula)
    values (trim(p_nombre), left(trim(coalesce(p_telefono, '')), 30), left(trim(coalesce(p_cedula, '')), 20)) returning id into v_c;
  end if;
  select nombre into v_nombre from public.clientes where id = v_c;
  if v_nombre is null then raise exception 'El cliente no existe.'; end if;
  perform privado.tomar(r, v_c, p_numeros, 'panel', now() + make_interval(hours => r.horas_apartado));
  if coalesce(p_monto, 0) > 0 then
    insert into public.pagos (rifa_id, cliente_id, monto, metodo, referencia, estado, origen, revisado, revisado_por)
    values (r.id, v_c, round(p_monto, 2), coalesce(nullif(trim(p_metodo), ''), 'Efectivo'), coalesce(p_referencia, ''), 'aprobado', 'panel', now(), auth.uid())
    returning id into v_pago;
    perform privado.repartir(v_pago, r.id, p_numeros, round(p_monto, 2));
    perform privado.aplicar(v_pago);
  end if;
  perform privado.evento(r.id, 'venta', 'Venta en panel a ' || v_nombre || ': ' || privado.lista(r.id, p_numeros));
  return v_pago; -- null si solo apartó
end $$;

create function public.admin_abonar(p_rifa uuid, p_numero int, p_monto numeric, p_metodo text, p_referencia text) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.boletos; v_pago uuid;
begin
  perform privado.exigir_admin();
  if exists (select 1 from public.rifas where id = p_rifa and estado = 'sorteada') then raise exception 'La rifa ya fue sorteada.'; end if;
  perform privado.liberar_vencidos(p_rifa);
  select * into b from public.boletos where rifa_id = p_rifa and numero = p_numero for update;
  if b.numero is null then raise exception 'Ese número está libre.'; end if;
  if coalesce(p_monto, 0) <= 0 then raise exception 'Escribe el monto del abono.'; end if;
  insert into public.pagos (rifa_id, cliente_id, monto, metodo, referencia, estado, origen, revisado, revisado_por)
  values (p_rifa, b.cliente_id, round(p_monto, 2), coalesce(nullif(trim(p_metodo), ''), 'Efectivo'), coalesce(p_referencia, ''), 'aprobado', 'panel', now(), auth.uid())
  returning id into v_pago;
  perform privado.repartir(v_pago, p_rifa, array[p_numero], round(p_monto, 2));
  perform privado.aplicar(v_pago);
  perform privado.evento(p_rifa, 'venta', 'Abono de ' || round(p_monto, 2) || ' registrado al ' || privado.fmt(p_rifa, p_numero));
end $$;

create function public.admin_liberar(p_rifa uuid, p_numero int) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.boletos; v_nombre text;
begin
  perform privado.exigir_admin();
  if exists (select 1 from public.rifas where id = p_rifa and estado = 'sorteada') then raise exception 'La rifa ya fue sorteada.'; end if;
  select * into b from public.boletos where rifa_id = p_rifa and numero = p_numero for update;
  if b.numero is null then raise exception 'Ese número ya está libre.'; end if;
  if privado.en_revision(p_rifa, p_numero) > 0 then raise exception 'Tiene un pago por revisar. Apruébalo o recházalo primero.'; end if;
  select nombre into v_nombre from public.clientes where id = b.cliente_id;
  delete from public.boletos where rifa_id = p_rifa and numero = p_numero;
  perform privado.evento(p_rifa, 'liberado', 'Liberaste el ' || privado.fmt(p_rifa, p_numero) || ' de ' || v_nombre ||
    case when b.abonado > 0 then ' (tenía ' || b.abonado || ' abonados)' else '' end);
end $$;

create function public.admin_clientes(p_rifa uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'nombre', c.nombre, 'telefono', c.telefono, 'cedula', c.cedula, 'correo', c.correo,
      'web', c.user_id is not null, 'creado', c.creado, 'boletos', coalesce(x.n, 0), 'abonado', coalesce(x.ab, 0), 'debe', coalesce(x.de, 0))
      order by coalesce(x.n, 0) desc, c.nombre)
    from public.clientes c left join (
      select cliente_id, count(*) n, sum(abonado) ab, sum(precio - abonado) de from public.boletos where rifa_id = p_rifa group by 1
    ) x on x.cliente_id = c.id), '[]'::jsonb);
end $$;

create function public.admin_eventos(p_rifa uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return coalesce((select jsonb_agg(x) from (
    select id, tipo, texto, leido, creado from public.eventos where rifa_id = p_rifa order by id desc limit 100) x), '[]'::jsonb);
end $$;

create function public.admin_leer_eventos(p_rifa uuid, p_hasta bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  update public.eventos set leido = true where rifa_id = p_rifa and not leido and id <= p_hasta;
end $$;

create function public.admin_metodos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return coalesce((select jsonb_agg(to_jsonb(m) order by orden, nombre) from public.metodos_pago m), '[]'::jsonb);
end $$;

create function public.admin_guardar_metodo(p_id uuid, p_nombre text, p_detalle text, p_activo boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  if length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'Ponle nombre al método de pago.'; end if;
  if p_id is null then
    insert into public.metodos_pago (nombre, detalle, activo, orden)
    values (trim(p_nombre), coalesce(p_detalle, ''), p_activo, (select coalesce(max(orden), 0) + 1 from public.metodos_pago));
  else
    update public.metodos_pago set nombre = trim(p_nombre), detalle = coalesce(p_detalle, ''), activo = p_activo where id = p_id;
  end if;
end $$;

create function public.admin_ganador(p_rifa uuid, p_numero int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.rifas; v jsonb;
begin
  perform privado.exigir_admin();
  select * into r from public.rifas where id = p_rifa for update;
  if r.id is null then raise exception 'La rifa no existe.'; end if;
  if r.estado = 'sorteada' then raise exception 'Esta rifa ya tiene ganador.'; end if;
  if p_numero is null or p_numero < 0 or p_numero >= r.total then raise exception 'Ese número no existe en esta rifa.'; end if;
  if exists (select 1 from public.pagos where rifa_id = r.id and estado = 'pendiente') then
    raise exception 'Quedan pagos por revisar. Resuélvelos antes de registrar el ganador.';
  end if;
  update public.rifas set estado = 'sorteada', ganador = p_numero where id = r.id;
  select jsonb_build_object('nombre', c.nombre, 'telefono', c.telefono, 'pagado', b.abonado >= b.precio) into v
  from public.boletos b join public.clientes c on c.id = b.cliente_id where b.rifa_id = r.id and b.numero = p_numero;
  perform privado.evento(r.id, 'ganador', 'Número ganador: ' || privado.fmt(r.id, p_numero) || coalesce(' · ' || (v->>'nombre'), ' · no fue vendido'));
  return v;
end $$;

-- ───────────────────────── Permisos ─────────────────────────

revoke execute on all functions in schema public from public, anon, authenticated;
revoke all on schema privado from public, anon, authenticated;
grant execute on function public.rifa_actual(), public.numeros_tomados(uuid), public.recibo(uuid) to anon, authenticated;
grant execute on function
  public.mi_perfil(), public.guardar_perfil(text, text, text), public.metodos(),
  public.apartar(uuid, int[]), public.soltar(uuid, int), public.mis_boletos(), public.mis_pagos(),
  public.reportar_pago(uuid, int[], numeric, text, text, text),
  public.admin_rifas(), public.admin_guardar_rifa(jsonb), public.admin_resumen(uuid), public.admin_boletos(uuid),
  public.admin_pagos(uuid), public.admin_revisar_pago(uuid, boolean, text),
  public.admin_vender(uuid, int[], uuid, text, text, text, numeric, text, text),
  public.admin_abonar(uuid, int, numeric, text, text), public.admin_liberar(uuid, int),
  public.admin_clientes(uuid), public.admin_eventos(uuid), public.admin_leer_eventos(uuid, bigint),
  public.admin_metodos(), public.admin_guardar_metodo(uuid, text, text, boolean), public.admin_ganador(uuid, int)
  to authenticated;
