-- Datos inventados para el modo demo.
insert into public.rifas (id, titulo, premio, descripcion, total, precio, abono_minimo, tasa_bs, horas_apartado, max_por_cliente, fecha_sorteo, loteria, whatsapp, estado)
values ('00000000-0000-4000-8000-000000000001', 'Gánate El Bandolero', 'Chevrolet Corsa 1.6 con todo su sonido', 'Un solo premio y un solo ganador.',
  1000, 10, 2, null, 24, 30, null, '', '', 'activa');
insert into public.metodos_pago (nombre, detalle, orden) values
  ('Pago móvil', E'Banco: (por configurar)\nTeléfono: (por configurar)\nCédula: (por configurar)', 1),
  ('Zelle', E'Correo: (por configurar)', 2),
  ('Efectivo', 'Coordina la entrega con el organizador y sube una foto del recibo.', 3);
insert into public.clientes (nombre, telefono, cedula)
select n || ' ' || a, '04140000' || lpad((row_number() over ())::text, 3, '0'), 'V-000' || lpad((row_number() over ())::text, 3, '0')
from unnest(array['Ana','Luis','María','José','Carla','Pedro','Rosa','Iván']) n, unnest(array['Prueba','Demo','Ejemplo','Muestra','Ficticio']) a;
insert into public.boletos (rifa_id, numero, cliente_id, precio, abonado, vence, origen, creado)
select r.id, n, c.id, 10, x.ab, case when x.ab = 0 then now() + interval '20 hours' end, case when n % 4 = 0 then 'panel' else 'web' end, now() - make_interval(hours => (n * 7) % 400)
from public.rifas r, (select n, (n * 7919) % 1000 h from generate_series(0, 999) n) s
cross join lateral (select case when h % 10 < 7 then 10 when h % 10 < 9 then 4 else 0 end ab) x
join lateral (select id from public.clientes order by cedula offset (s.h % 40) limit 1) c on true
where s.h < 380;
do $$ declare b record; v uuid; begin
  for b in select * from public.boletos where abonado > 0 loop
    insert into public.pagos (rifa_id, cliente_id, monto, metodo, referencia, estado, origen, creado, revisado)
    values (b.rifa_id, b.cliente_id, b.abonado, (array['Pago móvil','Pago móvil','Zelle','Efectivo'])[1 + b.numero % 4], lpad(((b.numero * 7919) % 1000000)::text, 6, '0'), 'aprobado', b.origen, b.creado, b.creado)
    returning id into v;
    insert into public.pago_boletos values (v, b.numero, b.abonado);
  end loop;
  update public.pagos p set recibo = x.n from (select id, row_number() over (order by creado, id) n from public.pagos) x where x.id = p.id;
  perform setval('privado.recibos', (select max(recibo) from public.pagos));
  for b in select * from public.boletos where abonado = 4 order by numero limit 5 loop
    insert into public.pagos (rifa_id, cliente_id, monto, metodo, referencia, comprobante)
    values (b.rifa_id, b.cliente_id, 6, 'Pago móvil', lpad(((b.numero * 104729) % 1000000)::text, 6, '0'), 'demo/ejemplo') returning id into v;
    insert into public.pago_boletos values (v, b.numero, 6);
    insert into public.eventos (rifa_id, tipo, texto) select b.rifa_id, 'pago', c.nombre || ' reportó un pago de 6.00 por ' || lpad(b.numero::text, 3, '0') from public.clientes c where c.id = b.cliente_id;
  end loop;
end $$;
insert into auth.archivos values ('demo/ejemplo', 'data:image/svg+xml;utf8,' || replace('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="white"/><rect x="60" y="60" width="480" height="680" fill="none" stroke="black" stroke-width="4"/><text x="300" y="380" font-family="sans-serif" font-size="40" font-weight="700" text-anchor="middle">COMPROBANTE</text><text x="300" y="430" font-family="sans-serif" font-size="28" text-anchor="middle">de ejemplo</text></svg>', '#', '%23'));
insert into auth.users (email, clave, raw_user_meta_data) values
  ('admin@demo.com', 'demo1234', '{"nombre":"Administrador Demo","telefono":"04140000000"}'),
  ('cliente@demo.com', 'demo1234', '{"nombre":"Cliente Demo","telefono":"04140000999","cedula":"V-000999"}');
insert into public.admins (user_id) select id from auth.users where email = 'admin@demo.com';
