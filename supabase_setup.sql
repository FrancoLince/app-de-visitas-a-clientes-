-- Ejecutar completo en SQL Editor de Supabase.

create table if not exists public.vendedores (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  email text not null,
  rol text not null default 'vendedor'
    check (rol in ('vendedor', 'supervisor', 'admin')),
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.visitas (
  id uuid primary key default gen_random_uuid(),
  vendedor_id uuid not null references public.vendedores(id) on delete restrict,
  name text not null,
  address text,
  phone text,
  interested boolean,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  status text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.visitas
  add column if not exists phone text,
  add column if not exists interested boolean;

alter table public.visitas drop constraint if exists visitas_status_check;
alter table public.visitas alter column status drop default;

update public.visitas
set
  status = case status
    when 'visitado' then 'no_interesado'
    when 'interesado' then 'interesado'
    when 'contactado' then 'interesado'
    when 'cerrado' then 'venta_cerrada'
    else status
  end,
  interested = case status
    when 'visitado' then false
    when 'interesado' then true
    when 'contactado' then true
    when 'cerrado' then true
    else interested
  end;

alter table public.visitas
  add constraint visitas_status_check
  check (status in ('interesado', 'no_interesado', 'venta_cerrada'));

create index if not exists visitas_vendedor_idx on public.visitas(vendedor_id);
create index if not exists visitas_status_idx on public.visitas(status);
create index if not exists visitas_coords_idx on public.visitas(lat, lng);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists vendedores_updated_at on public.vendedores;
create trigger vendedores_updated_at
before update on public.vendedores
for each row execute function public.set_updated_at();

drop trigger if exists visitas_updated_at on public.visitas;
create trigger visitas_updated_at
before update on public.visitas
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.vendedores (id, nombre, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.email, '')
  )
  on conflict (id) do update
    set nombre = excluded.nombre,
        email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.vendedores enable row level security;
alter table public.visitas enable row level security;

drop policy if exists "vendedores pueden ver el equipo" on public.vendedores;
create policy "vendedores pueden ver el equipo"
on public.vendedores for select to authenticated
using (true);

drop policy if exists "cada vendedor actualiza su perfil" on public.vendedores;
create policy "cada vendedor actualiza su perfil"
on public.vendedores for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "usuarios autenticados ven visitas" on public.visitas;
create policy "usuarios autenticados ven visitas"
on public.visitas for select to authenticated
using (true);

drop policy if exists "usuarios autenticados crean visitas" on public.visitas;
create policy "usuarios autenticados crean visitas"
on public.visitas for insert to authenticated
with check (vendedor_id = auth.uid());

drop policy if exists "usuarios autenticados actualizan visitas" on public.visitas;
create policy "usuarios autenticados actualizan visitas"
on public.visitas for update to authenticated
using (true)
with check (true);

drop policy if exists "el creador elimina visitas" on public.visitas;
create policy "el creador elimina visitas"
on public.visitas for delete to authenticated
using (vendedor_id = auth.uid());

grant usage on schema public to authenticated;
grant select, update on public.vendedores to authenticated;
grant select, insert, update, delete on public.visitas to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'visitas'
  ) then
    alter publication supabase_realtime add table public.visitas;
  end if;
end;
$$;
