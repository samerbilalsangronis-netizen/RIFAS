-- Imita lo mínimo de Supabase para correr el mismo esquema en el navegador y en las pruebas.
create role anon; create role authenticated;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, clave text, raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('demo.uid', true), '')::uuid $$;
create table auth.archivos (ruta text primary key, datos text not null);
