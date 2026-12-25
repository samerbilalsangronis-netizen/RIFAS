-- Comprobantes de pago: carpeta privada. Cada cliente sube y ve solo los suyos; el administrador los ve todos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf']);

-- Las políticas se evalúan con el rol del usuario, por eso esta función sí es ejecutable (solo dice si TÚ eres admin).
create function public.soy_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select privado.es_admin(); $$;
revoke execute on function public.soy_admin() from public, anon;
grant execute on function public.soy_admin() to authenticated;

create policy "subir mis comprobantes" on storage.objects for insert to authenticated
  with check (bucket_id = 'comprobantes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "ver comprobantes" on storage.objects for select to authenticated
  using (bucket_id = 'comprobantes' and ((storage.foldername(name))[1] = auth.uid()::text or public.soy_admin()));
