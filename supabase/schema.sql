-- =====================================================================
-- HansTeck: esquema de base de datos (Supabase / PostgreSQL)
-- Ejecutar completo en Supabase > SQL Editor > New query > Run
-- =====================================================================

-- ---------- Reinicio: borra lo creado en un intento anterior ----------
-- Permite volver a ejecutar este archivo sin errores. OJO: borra los datos
-- de estas tablas, así que úsalo solo al instalar por primera vez.
drop view if exists v_top_productos, v_ventas_detalle;
drop table if exists venta_items, ventas, compras, gastos, productos, puntos_entrega, categorias cascade;
drop function if exists aplicar_compra() cascade;
drop function if exists registrar_venta(jsonb, canal_venta, metodo_pago, bigint, text, text, text, estado_venta);
drop function if exists anular_venta(bigint);
drop type if exists canal_venta, metodo_pago, estado_venta cascade;
drop policy if exists "fotos publicas" on storage.objects;
drop policy if exists "equipo sube fotos" on storage.objects;
drop policy if exists "equipo edita fotos" on storage.objects;
drop policy if exists "equipo borra fotos" on storage.objects;

-- ---------- Tipos ----------
create type canal_venta as enum ('facebook', 'marketplace', 'whatsapp', 'web', 'presencial', 'otro');
create type metodo_pago as enum ('yape', 'plin', 'efectivo', 'transferencia', 'otro');
create type estado_venta as enum ('pendiente', 'entregada', 'anulada');

-- ---------- Catálogo ----------
create table categorias (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  orden int not null default 0
);

create table productos (
  id bigint generated always as identity primary key,
  nombre text not null,
  slug text not null unique,
  descripcion text,
  marca text,
  categoria_id bigint references categorias(id) on delete set null,
  precio_costo numeric(10,2) not null default 0 check (precio_costo >= 0),
  precio_venta numeric(10,2) not null check (precio_venta >= 0),
  precio_antes numeric(10,2),                    -- precio tachado para ofertas (opcional)
  stock int not null default 0,
  stock_minimo int not null default 2,
  imagen_url text,
  activo boolean not null default true,          -- visible en la web
  destacado boolean not null default false,
  creado_en timestamptz not null default now()
);

create table puntos_entrega (
  id bigint generated always as identity primary key,
  nombre text not null,
  referencia text,
  activo boolean not null default true
);

-- ---------- Ventas ----------
create table ventas (
  id bigint generated always as identity primary key,
  fecha timestamptz not null default now(),
  cliente_nombre text,
  cliente_telefono text,
  canal canal_venta not null default 'whatsapp',
  metodo_pago metodo_pago not null default 'yape',
  punto_entrega_id bigint references puntos_entrega(id) on delete set null,
  estado estado_venta not null default 'entregada',
  total numeric(10,2) not null default 0,
  notas text,
  vendedor uuid references auth.users(id) default auth.uid()
);

create table venta_items (
  id bigint generated always as identity primary key,
  venta_id bigint not null references ventas(id) on delete cascade,
  producto_id bigint not null references productos(id),
  cantidad int not null check (cantidad > 0),
  precio_unitario numeric(10,2) not null,
  costo_unitario numeric(10,2) not null          -- costo al momento de vender, para calcular ganancia real
);

-- ---------- Compras a proveedores (suben el stock) ----------
create table compras (
  id bigint generated always as identity primary key,
  fecha timestamptz not null default now(),
  proveedor text,
  producto_id bigint not null references productos(id),
  cantidad int not null check (cantidad > 0),
  costo_unitario numeric(10,2) not null check (costo_unitario >= 0),
  notas text
);

-- ---------- Gastos (pasajes, publicidad FB, bolsas, etc.) ----------
create table gastos (
  id bigint generated always as identity primary key,
  fecha date not null default current_date,
  categoria text not null default 'otros',        -- publicidad, transporte, empaque, otros...
  descripcion text,
  monto numeric(10,2) not null check (monto > 0)
);

-- =====================================================================
-- Lógica de stock
-- =====================================================================

-- Una compra suma stock y actualiza el costo con promedio ponderado
create or replace function aplicar_compra() returns trigger
language plpgsql as $$
declare p productos%rowtype;
begin
  select * into p from productos where id = new.producto_id for update;
  update productos set
    precio_costo = case
      when greatest(p.stock, 0) + new.cantidad = 0 then new.costo_unitario
      else round((greatest(p.stock, 0) * p.precio_costo + new.cantidad * new.costo_unitario)
                 / (greatest(p.stock, 0) + new.cantidad), 2)
    end,
    stock = p.stock + new.cantidad
  where id = new.producto_id;
  return new;
end $$;

create trigger trg_aplicar_compra after insert on compras
for each row execute function aplicar_compra();

-- Registrar una venta completa de forma atómica (descuenta stock)
-- items: [{"producto_id": 1, "cantidad": 2, "precio_unitario": 45.00}, ...]
create or replace function registrar_venta(
  items jsonb,
  p_canal canal_venta default 'whatsapp',
  p_metodo_pago metodo_pago default 'yape',
  p_punto_entrega_id bigint default null,
  p_cliente_nombre text default null,
  p_cliente_telefono text default null,
  p_notas text default null,
  p_estado estado_venta default 'entregada'
) returns bigint
language plpgsql security invoker as $$
declare
  v_id bigint;
  it jsonb;
  p productos%rowtype;
  v_total numeric(10,2) := 0;
begin
  if jsonb_array_length(items) = 0 then
    raise exception 'La venta no tiene productos';
  end if;

  insert into ventas (canal, metodo_pago, punto_entrega_id, cliente_nombre, cliente_telefono, notas, estado)
  values (p_canal, p_metodo_pago, p_punto_entrega_id, p_cliente_nombre, p_cliente_telefono, p_notas, p_estado)
  returning id into v_id;

  for it in select * from jsonb_array_elements(items) loop
    select * into p from productos where id = (it->>'producto_id')::bigint for update;
    if not found then raise exception 'Producto % no existe', it->>'producto_id'; end if;
    if p.stock < (it->>'cantidad')::int then
      raise exception 'Stock insuficiente de "%": quedan %', p.nombre, p.stock;
    end if;

    insert into venta_items (venta_id, producto_id, cantidad, precio_unitario, costo_unitario)
    values (v_id, p.id, (it->>'cantidad')::int,
            coalesce((it->>'precio_unitario')::numeric, p.precio_venta), p.precio_costo);

    update productos set stock = stock - (it->>'cantidad')::int where id = p.id;
    v_total := v_total + (it->>'cantidad')::int * coalesce((it->>'precio_unitario')::numeric, p.precio_venta);
  end loop;

  update ventas set total = v_total where id = v_id;
  return v_id;
end $$;

-- Anular una venta devuelve el stock
create or replace function anular_venta(p_venta_id bigint) returns void
language plpgsql security invoker as $$
begin
  if (select estado from ventas where id = p_venta_id) = 'anulada' then return; end if;
  update productos pr set stock = pr.stock + vi.cantidad
    from venta_items vi where vi.venta_id = p_venta_id and vi.producto_id = pr.id;
  update ventas set estado = 'anulada' where id = p_venta_id;
end $$;

-- =====================================================================
-- Vistas para reportes
-- =====================================================================
create or replace view v_ventas_detalle with (security_invoker = true) as
select v.id, v.fecha, v.canal, v.metodo_pago, v.estado, v.total, v.cliente_nombre,
       pe.nombre as punto_entrega,
       coalesce(sum(vi.cantidad * (vi.precio_unitario - vi.costo_unitario)), 0) as ganancia,
       coalesce(sum(vi.cantidad), 0) as unidades
from ventas v
left join venta_items vi on vi.venta_id = v.id
left join puntos_entrega pe on pe.id = v.punto_entrega_id
group by v.id, pe.nombre;

create or replace view v_top_productos with (security_invoker = true) as
select p.id, p.nombre, sum(vi.cantidad) as unidades,
       sum(vi.cantidad * vi.precio_unitario) as ingresos,
       sum(vi.cantidad * (vi.precio_unitario - vi.costo_unitario)) as ganancia
from venta_items vi
join ventas v on v.id = vi.venta_id and v.estado <> 'anulada'
join productos p on p.id = vi.producto_id
group by p.id, p.nombre;

-- =====================================================================
-- Seguridad (RLS): el público solo ve el catálogo activo;
-- los usuarios con login (tú y tu socio) pueden todo.
-- =====================================================================
alter table categorias enable row level security;
alter table productos enable row level security;
alter table puntos_entrega enable row level security;
alter table ventas enable row level security;
alter table venta_items enable row level security;
alter table compras enable row level security;
alter table gastos enable row level security;

create policy "publico ve categorias" on categorias for select using (true);
create policy "publico ve productos activos" on productos for select using (activo or auth.role() = 'authenticated');
create policy "publico ve puntos activos" on puntos_entrega for select using (activo or auth.role() = 'authenticated');

create policy "equipo categorias" on categorias for all to authenticated using (true) with check (true);
create policy "equipo productos" on productos for all to authenticated using (true) with check (true);
create policy "equipo puntos" on puntos_entrega for all to authenticated using (true) with check (true);
create policy "equipo ventas" on ventas for all to authenticated using (true) with check (true);
create policy "equipo venta_items" on venta_items for all to authenticated using (true) with check (true);
create policy "equipo compras" on compras for all to authenticated using (true) with check (true);
create policy "equipo gastos" on gastos for all to authenticated using (true) with check (true);

-- Permisos de tablas (igual que supabase/permisos.sql)
grant usage on schema public to anon, authenticated;

-- Público (visitantes de la web): solo lectura del catálogo, sin ver costos
grant select on categorias, puntos_entrega to anon;
revoke select on productos from anon;
grant select (id, nombre, slug, descripcion, marca, categoria_id, precio_venta, precio_antes,
              stock, imagen_url, activo, destacado, creado_en) on productos to anon;

-- Equipo (usuarios con login): todo
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function registrar_venta(jsonb, canal_venta, metodo_pago, bigint, text, text, text, estado_venta) to authenticated;
grant execute on function anular_venta(bigint) to authenticated;
revoke execute on function registrar_venta(jsonb, canal_venta, metodo_pago, bigint, text, text, text, estado_venta) from anon, public;
revoke execute on function anular_venta(bigint) from anon, public;

-- =====================================================================
-- Almacenamiento de fotos
-- =====================================================================
insert into storage.buckets (id, name, public) values ('productos', 'productos', true)
on conflict (id) do nothing;

create policy "fotos publicas" on storage.objects for select using (bucket_id = 'productos');
create policy "equipo sube fotos" on storage.objects for insert to authenticated with check (bucket_id = 'productos');
create policy "equipo edita fotos" on storage.objects for update to authenticated using (bucket_id = 'productos');
create policy "equipo borra fotos" on storage.objects for delete to authenticated using (bucket_id = 'productos');

-- =====================================================================
-- Datos iniciales (edítalos a tu gusto)
-- =====================================================================
insert into categorias (nombre, orden) values
  ('Audífonos', 1), ('Cargadores y cables', 2), ('Parlantes', 3),
  ('Accesorios de celular', 4), ('Smartwatch', 5), ('Otros', 9);

insert into puntos_entrega (nombre, referencia) values
  ('Plaza de Armas de Huaraz', 'Frente a la Catedral'),
  ('Mercado Central', 'Puerta principal'),
  ('UNASAM', 'Puerta de la Ciudad Universitaria'),
  ('Óvalo de Independencia', null);
