-- HansTeck 04: cuentas de clientes, pedidos web y seguridad de registros.
-- Ejecutar después de 03_formal.sql. No borra datos. Se puede ejecutar más de una vez.

-- ---------- Cuentas de clientes (separadas del equipo) ----------
create table if not exists cuentas_clientes (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text,
  telefono text,
  email text,
  creado_en timestamptz not null default now()
);

-- Quien se registra desde la tienda es cliente. Cualquier otro usuario nuevo
-- entra al equipo INACTIVO hasta que el administrador lo active
-- (antes entraba activo como vendedor: cualquiera podía registrarse y ver datos).
create or replace function crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data->>'tipo', '') = 'cliente' then
    insert into cuentas_clientes (id, email, nombre, telefono)
    values (new.id, new.email,
            left(nullif(trim(new.raw_user_meta_data->>'nombre'), ''), 120),
            left(nullif(trim(new.raw_user_meta_data->>'telefono'), ''), 20))
    on conflict (id) do nothing;
  else
    insert into perfiles (id, email, nombre, rol, activo)
    values (new.id, new.email, split_part(new.email, '@', 1),
            case when exists (select 1 from perfiles) then 'vendedor'::rol_usuario else 'admin'::rol_usuario end,
            not exists (select 1 from perfiles))
    on conflict (id) do nothing;
  end if;
  return new;
end $$;

alter table cuentas_clientes enable row level security;
drop policy if exists "cliente ve su cuenta" on cuentas_clientes;
drop policy if exists "cliente edita su cuenta" on cuentas_clientes;
create policy "cliente ve su cuenta" on cuentas_clientes for select to authenticated using (id = auth.uid() or es_equipo());
create policy "cliente edita su cuenta" on cuentas_clientes for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------- Pedidos desde la tienda web ----------
create table if not exists pedidos_web (
  id bigint generated always as identity primary key,
  creado_en timestamptz not null default now(),
  cuenta_id uuid references cuentas_clientes(id) on delete set null,
  nombre text not null,
  telefono text,
  punto_entrega_id bigint references puntos_entrega(id) on delete set null,
  metodo_pago text,
  notas text,
  items jsonb not null,
  total numeric(10,2) not null default 0,
  estado text not null default 'nuevo' check (estado in ('nuevo', 'confirmado', 'convertido', 'cancelado')),
  venta_id bigint references ventas(id) on delete set null,
  atendido_por uuid references auth.users(id),
  actualizado_en timestamptz not null default now()
);
create index if not exists pedidos_web_estado_idx on pedidos_web (estado, creado_en desc);
create index if not exists pedidos_web_cuenta_idx on pedidos_web (cuenta_id, creado_en desc);

alter table pedidos_web enable row level security;
drop policy if exists "ver pedidos web" on pedidos_web;
drop policy if exists "equipo atiende pedidos web" on pedidos_web;
create policy "ver pedidos web" on pedidos_web for select to authenticated using (cuenta_id = auth.uid() or es_equipo());
create policy "equipo atiende pedidos web" on pedidos_web for update to authenticated using (es_equipo()) with check (es_equipo());

-- Crea el pedido con los precios reales de la base (no los que manda el navegador).
-- Funciona con cuenta o como invitado.
create or replace function crear_pedido_web(
  p_items jsonb, p_nombre text, p_telefono text default null,
  p_punto_entrega_id bigint default null, p_metodo_pago text default null, p_notas text default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_items jsonb := '[]'::jsonb; v_total numeric := 0; v_id bigint; v_cuenta uuid; it jsonb; p record; v_cant int;
begin
  if coalesce(trim(p_nombre), '') = '' then raise exception 'Escribe tu nombre'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'El carrito está vacío'; end if;
  if jsonb_array_length(p_items) > 30 then raise exception 'Demasiados productos en un pedido'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    v_cant := least(greatest(coalesce((it->>'cantidad')::int, 0), 0), 50);
    continue when v_cant = 0;
    select id, nombre, precio_venta into p from productos where id = (it->>'producto_id')::bigint and activo;
    continue when not found;
    v_items := v_items || jsonb_build_object('producto_id', p.id, 'nombre', p.nombre, 'cantidad', v_cant, 'precio', p.precio_venta);
    v_total := v_total + v_cant * p.precio_venta;
  end loop;
  if jsonb_array_length(v_items) = 0 then raise exception 'Los productos ya no están disponibles'; end if;

  select id into v_cuenta from cuentas_clientes where id = auth.uid();
  insert into pedidos_web (cuenta_id, nombre, telefono, punto_entrega_id, metodo_pago, notas, items, total)
  values (v_cuenta, left(trim(p_nombre), 120), left(nullif(trim(p_telefono), ''), 20),
          (select id from puntos_entrega where id = p_punto_entrega_id and activo),
          left(nullif(trim(p_metodo_pago), ''), 30), left(nullif(trim(p_notas), ''), 500), v_items, v_total)
  returning id into v_id;
  return v_id;
end $$;

-- ---------- Cerrar huecos para usuarios que no son del equipo ----------
-- Los productos inactivos y puntos inactivos solo los ve el equipo
drop policy if exists "publico ve productos activos" on productos;
create policy "publico ve productos activos" on productos for select using (activo or es_equipo());
drop policy if exists "publico ve puntos activos" on puntos_entrega;
create policy "publico ve puntos activos" on puntos_entrega for select using (activo or es_equipo());

-- Solo el equipo sube o borra fotos
drop policy if exists "equipo sube fotos" on storage.objects;
drop policy if exists "equipo edita fotos" on storage.objects;
drop policy if exists "equipo borra fotos" on storage.objects;
create policy "equipo sube fotos" on storage.objects for insert to authenticated with check (bucket_id = 'productos' and public.es_equipo());
create policy "equipo edita fotos" on storage.objects for update to authenticated using (bucket_id = 'productos' and public.es_equipo());
create policy "equipo borra fotos" on storage.objects for delete to authenticated using (bucket_id = 'productos' and public.es_equipo());

-- ---------- Permisos ----------
grant select, update on cuentas_clientes to authenticated;
grant select, update on pedidos_web to authenticated;
grant execute on function crear_pedido_web(jsonb, text, text, bigint, text, text) to anon, authenticated;
