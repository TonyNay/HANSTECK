-- HansTeck: actualización completa (permisos + GestiónPRO + formal + tienda + perfil). No borra datos. Se puede ejecutar más de una vez.

-- ===================== permisos.sql =====================
-- =====================================================================
-- Permisos de acceso (los proyectos nuevos de Supabase ya no los dan solos)
-- Seguro de ejecutar varias veces. No borra datos.
-- =====================================================================
grant usage on schema public to anon, authenticated;

-- Público (visitantes de la web): solo lectura del catálogo, sin ver costos
grant select on categorias, puntos_entrega to anon;
revoke select on productos from anon;
grant select (id, nombre, slug, descripcion, marca, categoria_id, precio_venta, precio_antes,
              stock, imagen_url, activo, destacado, creado_en) on productos to anon;

-- Equipo (usuarios con login): todo
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
-- Funciones de venta (se ignoran si ya fueron reemplazadas por 02/03)
do $$ begin
  grant execute on function registrar_venta(jsonb, canal_venta, metodo_pago, bigint, text, text, text, estado_venta) to authenticated;
  revoke execute on function registrar_venta(jsonb, canal_venta, metodo_pago, bigint, text, text, text, estado_venta) from anon, public;
exception when undefined_function then null; end $$;
do $$ begin
  grant execute on function anular_venta(bigint) to authenticated;
  revoke execute on function anular_venta(bigint) from anon, public;
exception when undefined_function then null; end $$;

-- ===================== 02_gestionpro.sql =====================
-- =====================================================================
-- HansTeck · Migración 02: módulos traídos de GestiónPRO
-- Clientes, proveedores, órdenes de compra, kardex, caja por turnos,
-- roles de usuario y código de barras.
--
-- Ejecutar DESPUÉS de schema.sql. NO borra datos y se puede ejecutar
-- varias veces sin problemas.
-- =====================================================================

-- ---------- Roles de usuario ----------
do $$ begin
  create type rol_usuario as enum ('admin', 'vendedor', 'almacen');
exception when duplicate_object then null; end $$;

create table if not exists perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text,
  email text,
  rol rol_usuario not null default 'vendedor',
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

-- Cada usuario nuevo de Supabase Auth recibe su perfil; el primero es admin
create or replace function crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, email, nombre, rol)
  values (new.id, new.email, split_part(new.email, '@', 1),
          case when exists (select 1 from perfiles) then 'vendedor'::rol_usuario else 'admin'::rol_usuario end)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists trg_crear_perfil on auth.users;
create trigger trg_crear_perfil after insert on auth.users
for each row execute function crear_perfil();

-- Perfiles para los usuarios que ya existían (el más antiguo queda como admin)
insert into perfiles (id, email, nombre, rol)
select u.id, u.email, split_part(u.email, '@', 1),
       case when row_number() over (order by u.created_at) = 1
             and not exists (select 1 from perfiles where rol = 'admin')
            then 'admin'::rol_usuario else 'vendedor'::rol_usuario end
from auth.users u
on conflict (id) do nothing;

create or replace function mi_rol() returns rol_usuario
language sql stable security definer set search_path = public as $$
  select rol from perfiles where id = auth.uid() and activo
$$;

create or replace function es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mi_rol() = 'admin', false)
$$;

-- ---------- Clientes y proveedores ----------
create table if not exists clientes (
  id bigint generated always as identity primary key,
  nombre text not null,
  documento text,                 -- DNI o RUC
  telefono text,
  email text,
  direccion text,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table if not exists proveedores (
  id bigint generated always as identity primary key,
  nombre text not null,
  ruc text,
  telefono text,
  email text,
  direccion text,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

alter table productos add column if not exists codigo_barra text;
alter table productos add column if not exists proveedor_id bigint references proveedores(id) on delete set null;
create unique index if not exists productos_codigo_barra_uq on productos (codigo_barra) where codigo_barra is not null and codigo_barra <> '';

alter table ventas add column if not exists cliente_id bigint references clientes(id) on delete set null;
alter type metodo_pago add value if not exists 'tarjeta';

alter table compras add column if not exists proveedor_id bigint references proveedores(id) on delete set null;
alter table compras add column if not exists orden_id bigint;

-- ---------- Órdenes de compra (solicitada → recibida) ----------
do $$ begin
  create type estado_orden as enum ('solicitada', 'recibida', 'anulada');
exception when duplicate_object then null; end $$;

create table if not exists ordenes_compra (
  id bigint generated always as identity primary key,
  fecha timestamptz not null default now(),
  proveedor_id bigint references proveedores(id) on delete set null,
  estado estado_orden not null default 'solicitada',
  total numeric(10,2) not null default 0,
  fecha_recepcion timestamptz,
  notas text,
  usuario uuid default auth.uid() references auth.users(id) on delete set null
);

create table if not exists orden_compra_items (
  id bigint generated always as identity primary key,
  orden_id bigint not null references ordenes_compra(id) on delete cascade,
  producto_id bigint not null references productos(id),
  cantidad int not null check (cantidad > 0),
  costo_unitario numeric(10,2) not null check (costo_unitario >= 0)
);

-- Recibir una orden: cada ítem entra como compra (suma stock y recalcula costo)
create or replace function recibir_orden(p_orden_id bigint) returns void
language plpgsql security invoker as $$
declare o ordenes_compra%rowtype; prov text;
begin
  select * into o from ordenes_compra where id = p_orden_id for update;
  if not found then raise exception 'La orden % no existe', p_orden_id; end if;
  if o.estado <> 'solicitada' then raise exception 'La orden ya está %', o.estado; end if;
  select nombre into prov from proveedores where id = o.proveedor_id;

  perform set_config('hansteck.mov_ref', 'Orden #' || p_orden_id, true);
  insert into compras (proveedor, proveedor_id, orden_id, producto_id, cantidad, costo_unitario, notas)
  select prov, o.proveedor_id, o.id, i.producto_id, i.cantidad, i.costo_unitario, 'Orden #' || o.id
  from orden_compra_items i where i.orden_id = o.id;

  update ordenes_compra set estado = 'recibida', fecha_recepcion = now() where id = o.id;
end $$;

-- ---------- Kardex: historial de movimientos de stock ----------
create table if not exists movimientos_inventario (
  id bigint generated always as identity primary key,
  fecha timestamptz not null default now(),
  producto_id bigint not null references productos(id) on delete cascade,
  tipo text not null,             -- inicial, compra, venta, devolucion, ajuste
  cantidad int not null,          -- positiva entra, negativa sale
  stock_anterior int not null,
  stock_nuevo int not null,
  referencia text,                -- n.º de venta u orden
  usuario uuid default auth.uid()
);
create index if not exists mov_inv_producto_idx on movimientos_inventario (producto_id, fecha desc);

-- Cualquier cambio de stock queda registrado. Las funciones de venta/compra
-- indican el tipo con set_config('hansteck.mov_tipo', ...); si no, es "ajuste".
create or replace function registrar_movimiento_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_tipo text := nullif(current_setting('hansteck.mov_tipo', true), '');
        v_ref text := nullif(current_setting('hansteck.mov_ref', true), '');
begin
  if tg_op = 'INSERT' then
    if new.stock <> 0 then
      insert into movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo)
      values (new.id, 'inicial', new.stock, 0, new.stock);
    end if;
  elsif new.stock is distinct from old.stock then
    insert into movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, referencia)
    values (new.id, coalesce(v_tipo, 'ajuste'), new.stock - old.stock, old.stock, new.stock, v_ref);
  end if;
  return new;
end $$;

drop trigger if exists trg_kardex on productos;
create trigger trg_kardex after insert or update of stock on productos
for each row execute function registrar_movimiento_stock();

-- La compra se marca como tipo "compra" en el kardex
create or replace function aplicar_compra() returns trigger
language plpgsql as $$
declare p productos%rowtype;
begin
  perform set_config('hansteck.mov_tipo', 'compra', true);
  if current_setting('hansteck.mov_ref', true) is null or current_setting('hansteck.mov_ref', true) = '' then
    perform set_config('hansteck.mov_ref', 'Compra #' || new.id, true);
  end if;
  select * into p from productos where id = new.producto_id for update;
  update productos set
    precio_costo = case
      when greatest(p.stock, 0) + new.cantidad = 0 then new.costo_unitario
      else round((greatest(p.stock, 0) * p.precio_costo + new.cantidad * new.costo_unitario)
                 / (greatest(p.stock, 0) + new.cantidad), 2)
    end,
    stock = p.stock + new.cantidad
  where id = new.producto_id;
  perform set_config('hansteck.mov_tipo', '', true);
  return new;
end $$;

-- registrar_venta ahora acepta cliente y marca el kardex
drop function if exists registrar_venta(jsonb, canal_venta, metodo_pago, bigint, text, text, text, estado_venta);
create or replace function registrar_venta(
  items jsonb,
  p_canal canal_venta default 'whatsapp',
  p_metodo_pago metodo_pago default 'yape',
  p_punto_entrega_id bigint default null,
  p_cliente_nombre text default null,
  p_cliente_telefono text default null,
  p_notas text default null,
  p_estado estado_venta default 'entregada',
  p_cliente_id bigint default null
) returns bigint
language plpgsql security invoker as $$
declare
  v_id bigint;
  it jsonb;
  p productos%rowtype;
  v_total numeric(10,2) := 0;
  v_cant int;
  v_precio numeric(10,2);
begin
  if jsonb_array_length(items) = 0 then
    raise exception 'La venta no tiene productos';
  end if;

  if p_cliente_id is not null and (p_cliente_nombre is null or p_cliente_telefono is null) then
    select coalesce(p_cliente_nombre, nombre), coalesce(p_cliente_telefono, telefono)
      into p_cliente_nombre, p_cliente_telefono from clientes where id = p_cliente_id;
  end if;

  insert into ventas (canal, metodo_pago, punto_entrega_id, cliente_id, cliente_nombre, cliente_telefono, notas, estado)
  values (p_canal, p_metodo_pago, p_punto_entrega_id, p_cliente_id, p_cliente_nombre, p_cliente_telefono, p_notas, p_estado)
  returning id into v_id;

  perform set_config('hansteck.mov_tipo', 'venta', true);
  perform set_config('hansteck.mov_ref', 'Venta #' || v_id, true);

  for it in select * from jsonb_array_elements(items) loop
    select * into p from productos where id = (it->>'producto_id')::bigint for update;
    if not found then raise exception 'Producto % no existe', it->>'producto_id'; end if;
    v_cant := (it->>'cantidad')::int;
    if v_cant is null or v_cant <= 0 then raise exception 'Cantidad inválida para "%"', p.nombre; end if;
    if p.stock < v_cant then
      raise exception 'Stock insuficiente de "%": quedan %', p.nombre, p.stock;
    end if;
    v_precio := coalesce((it->>'precio_unitario')::numeric, p.precio_venta);

    insert into venta_items (venta_id, producto_id, cantidad, precio_unitario, costo_unitario)
    values (v_id, p.id, v_cant, v_precio, p.precio_costo);

    update productos set stock = stock - v_cant where id = p.id;
    v_total := v_total + v_cant * v_precio;
  end loop;

  perform set_config('hansteck.mov_tipo', '', true);
  perform set_config('hansteck.mov_ref', '', true);
  update ventas set total = v_total where id = v_id;
  return v_id;
end $$;

create or replace function anular_venta(p_venta_id bigint) returns void
language plpgsql security invoker as $$
begin
  if (select estado from ventas where id = p_venta_id) = 'anulada' then return; end if;
  perform set_config('hansteck.mov_tipo', 'devolucion', true);
  perform set_config('hansteck.mov_ref', 'Venta #' || p_venta_id || ' anulada', true);
  update productos pr set stock = pr.stock + vi.cantidad
    from venta_items vi where vi.venta_id = p_venta_id and vi.producto_id = pr.id;
  update ventas set estado = 'anulada' where id = p_venta_id;
  perform set_config('hansteck.mov_tipo', '', true);
  perform set_config('hansteck.mov_ref', '', true);
end $$;

-- ---------- Caja por turnos ----------
create table if not exists turnos_caja (
  id bigint generated always as identity primary key,
  usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  apertura timestamptz not null default now(),
  monto_inicial numeric(10,2) not null default 0,
  cierre timestamptz,
  monto_sistema numeric(10,2),      -- inicial + ventas en efectivo + ingresos − egresos
  monto_real numeric(10,2),         -- lo que se contó
  diferencia numeric(10,2),         -- sobrante (+) o faltante (−)
  estado text not null default 'abierto' check (estado in ('abierto', 'cerrado'))
);
create unique index if not exists un_turno_abierto_por_usuario on turnos_caja (usuario) where estado = 'abierto';

create table if not exists movimientos_caja (
  id bigint generated always as identity primary key,
  turno_id bigint not null references turnos_caja(id) on delete cascade,
  fecha timestamptz not null default now(),
  tipo text not null check (tipo in ('ingreso', 'egreso')),
  monto numeric(10,2) not null check (monto > 0),
  descripcion text not null,
  usuario uuid default auth.uid()
);

-- Resumen de un turno (también sirve para el turno abierto)
create or replace function resumen_turno(p_turno_id bigint)
returns table (monto_inicial numeric, ventas_efectivo numeric, ventas_otros numeric,
               ingresos numeric, egresos numeric, esperado numeric)
language sql stable security invoker as $$
  with t as (select * from turnos_caja where id = p_turno_id),
  v as (
    select coalesce(sum(total) filter (where metodo_pago = 'efectivo'), 0) as ef,
           coalesce(sum(total) filter (where metodo_pago <> 'efectivo'), 0) as otros
    from ventas, t
    where ventas.vendedor = t.usuario and ventas.estado <> 'anulada'
      and ventas.fecha >= t.apertura and ventas.fecha <= coalesce(t.cierre, now())
  ),
  m as (
    select coalesce(sum(monto) filter (where tipo = 'ingreso'), 0) as ing,
           coalesce(sum(monto) filter (where tipo = 'egreso'), 0) as egr
    from movimientos_caja where turno_id = p_turno_id
  )
  select t.monto_inicial, v.ef, v.otros, m.ing, m.egr, t.monto_inicial + v.ef + m.ing - m.egr
  from t, v, m
$$;

create or replace function cerrar_turno(p_turno_id bigint, p_monto_real numeric) returns void
language plpgsql security invoker as $$
declare r record;
begin
  perform 1 from turnos_caja where id = p_turno_id and estado = 'abierto' for update;
  if not found then raise exception 'El turno no está abierto'; end if;
  select * into r from resumen_turno(p_turno_id);
  update turnos_caja set cierre = now(), monto_sistema = r.esperado, monto_real = p_monto_real,
         diferencia = p_monto_real - r.esperado, estado = 'cerrado'
  where id = p_turno_id;
end $$;

-- ---------- Seguridad ----------
alter table perfiles enable row level security;
alter table clientes enable row level security;
alter table proveedores enable row level security;
alter table ordenes_compra enable row level security;
alter table orden_compra_items enable row level security;
alter table movimientos_inventario enable row level security;
alter table turnos_caja enable row level security;
alter table movimientos_caja enable row level security;

-- Solo usuarios activos del equipo
create or replace function es_equipo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and activo)
$$;

drop policy if exists "equipo ve perfiles" on perfiles;
drop policy if exists "admin edita perfiles" on perfiles;
create policy "equipo ve perfiles" on perfiles for select to authenticated using (id = auth.uid() or es_equipo());
create policy "admin edita perfiles" on perfiles for update to authenticated using (es_admin()) with check (es_admin());

do $$
declare t text;
begin
  foreach t in array array['clientes','proveedores','ordenes_compra','orden_compra_items','movimientos_caja'] loop
    execute format('drop policy if exists "equipo %1$s" on %1$I', t);
    execute format('create policy "equipo %1$s" on %1$I for all to authenticated using (es_equipo()) with check (es_equipo())', t);
  end loop;
end $$;

drop policy if exists "equipo kardex" on movimientos_inventario;
create policy "equipo kardex" on movimientos_inventario for select to authenticated using (es_equipo());

-- Cada quien ve y maneja su caja; el admin ve todas
drop policy if exists "caja propia" on turnos_caja;
create policy "caja propia" on turnos_caja for all to authenticated
  using (usuario = auth.uid() or es_admin()) with check (usuario = auth.uid() or es_admin());

-- Las tablas de la versión 1 ahora exigen usuario activo (ya no basta con tener login)
do $$
declare t text;
begin
  foreach t in array array['categorias','productos','puntos_entrega','ventas','venta_items','compras','gastos'] loop
    execute format('drop policy if exists "equipo %1$s" on %1$I', t);
    execute format('create policy "equipo %1$s" on %1$I for all to authenticated using (es_equipo()) with check (es_equipo())', t);
  end loop;
end $$;
-- (Las políticas antiguas tenían otros nombres; se reemplazan aquí)
drop policy if exists "equipo puntos" on puntos_entrega;

-- ---------- Permisos de tablas nuevas ----------
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
revoke execute on function registrar_venta(jsonb, canal_venta, metodo_pago, bigint, text, text, text, estado_venta, bigint) from anon, public;
revoke execute on function recibir_orden(bigint), cerrar_turno(bigint, numeric), resumen_turno(bigint) from anon, public;
do $$ begin revoke execute on function anular_venta(bigint) from anon, public; exception when undefined_function then null; end $$;

-- Vista de ventas con cliente (reemplaza la anterior, agrega columnas al final)
drop view if exists v_ventas_detalle;
create view v_ventas_detalle with (security_invoker = true) as
select v.id, v.fecha, v.canal, v.metodo_pago, v.estado, v.total, v.cliente_nombre,
       pe.nombre as punto_entrega,
       coalesce(sum(vi.cantidad * (vi.precio_unitario - vi.costo_unitario)), 0) as ganancia,
       coalesce(sum(vi.cantidad), 0) as unidades,
       v.cliente_id, v.vendedor, pf.nombre as vendedor_nombre
from ventas v
left join venta_items vi on vi.venta_id = v.id
left join puntos_entrega pe on pe.id = v.punto_entrega_id
left join perfiles pf on pf.id = v.vendedor
group by v.id, pe.nombre, pf.nombre;

-- ===================== 03_formal.sql =====================
-- =====================================================================
-- HansTeck · Migración 03: corrección de ventas, historial de precios,
-- ficha de producto para la tienda.
-- Ejecutar DESPUÉS de 02_gestionpro.sql. No borra datos. Re-ejecutable.
-- =====================================================================

-- ---------- Ficha de producto en la tienda ----------
alter table productos add column if not exists caracteristicas text;   -- una por línea
alter table productos add column if not exists garantia text;
alter table productos add column if not exists actualizado_en timestamptz default now();

-- ---------- Corrección de ventas ----------
-- El vendedor reporta una venta mal registrada; el administrador la anula
-- (devuelve stock) y el vendedor la vuelve a registrar bien.
alter table ventas add column if not exists solicitud_correccion text;
alter table ventas add column if not exists solicitud_por uuid references auth.users(id) on delete set null;
alter table ventas add column if not exists solicitud_en timestamptz;
alter table ventas add column if not exists motivo_anulacion text;
alter table ventas add column if not exists anulada_por uuid references auth.users(id) on delete set null;
alter table ventas add column if not exists anulada_en timestamptz;
alter table ventas add column if not exists reemplaza_venta_id bigint references ventas(id) on delete set null;

create or replace function solicitar_correccion(p_venta_id bigint, p_motivo text) returns void
language plpgsql security invoker as $$
begin
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Indica qué está mal en la venta'; end if;
  update ventas set solicitud_correccion = trim(p_motivo), solicitud_por = auth.uid(), solicitud_en = now()
  where id = p_venta_id and estado <> 'anulada';
  if not found then raise exception 'La venta no existe o ya está anulada'; end if;
end $$;

drop function if exists anular_venta(bigint);
create or replace function anular_venta(p_venta_id bigint, p_motivo text default null) returns void
language plpgsql security invoker as $$
begin
  if not es_admin() then raise exception 'Solo el administrador puede anular ventas'; end if;
  if (select estado from ventas where id = p_venta_id) = 'anulada' then return; end if;
  perform set_config('hansteck.mov_tipo', 'devolucion', true);
  perform set_config('hansteck.mov_ref', 'Venta #' || p_venta_id || ' anulada', true);
  update productos pr set stock = pr.stock + vi.cantidad
    from venta_items vi where vi.venta_id = p_venta_id and vi.producto_id = pr.id;
  update ventas set estado = 'anulada',
         motivo_anulacion = coalesce(p_motivo, solicitud_correccion, 'Anulada por el administrador'),
         anulada_por = auth.uid(), anulada_en = now()
  where id = p_venta_id;
  perform set_config('hansteck.mov_tipo', '', true);
  perform set_config('hansteck.mov_ref', '', true);
end $$;

create or replace function rechazar_correccion(p_venta_id bigint) returns void
language plpgsql security invoker as $$
begin
  if not es_admin() then raise exception 'Solo el administrador puede hacer esto'; end if;
  update ventas set solicitud_correccion = null, solicitud_por = null, solicitud_en = null where id = p_venta_id;
end $$;

-- ---------- Historial de precios (solo el administrador cambia precios) ----------
create table if not exists historial_precios (
  id bigint generated always as identity primary key,
  fecha timestamptz not null default now(),
  producto_id bigint not null references productos(id) on delete cascade,
  precio_anterior numeric(10,2),
  precio_nuevo numeric(10,2),
  usuario uuid default auth.uid()
);

create or replace function controlar_precio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.actualizado_en := now();
  if new.precio_venta is distinct from old.precio_venta then
    -- auth.uid() es null cuando lo ejecuta el sistema (SQL Editor): se permite
    if auth.uid() is not null and not es_admin() then
      raise exception 'Solo el administrador puede cambiar precios de venta';
    end if;
    insert into historial_precios (producto_id, precio_anterior, precio_nuevo) values (new.id, old.precio_venta, new.precio_venta);
  end if;
  return new;
end $$;

drop trigger if exists trg_controlar_precio on productos;
create trigger trg_controlar_precio before update on productos
for each row execute function controlar_precio();

alter table historial_precios enable row level security;
drop policy if exists "equipo historial_precios" on historial_precios;
create policy "equipo historial_precios" on historial_precios for select to authenticated using (es_equipo());

-- ---------- Vistas de reportes ----------
drop view if exists v_ventas_detalle;
create view v_ventas_detalle with (security_invoker = true) as
select v.id, v.fecha, v.canal, v.metodo_pago, v.estado, v.total, v.cliente_nombre,
       pe.nombre as punto_entrega,
       coalesce(sum(vi.cantidad * (vi.precio_unitario - vi.costo_unitario)), 0) as ganancia,
       coalesce(sum(vi.cantidad), 0) as unidades,
       v.cliente_id, v.vendedor, pf.nombre as vendedor_nombre,
       v.punto_entrega_id, v.solicitud_correccion, v.motivo_anulacion, v.reemplaza_venta_id, v.cliente_telefono, v.notas
from ventas v
left join venta_items vi on vi.venta_id = v.id
left join puntos_entrega pe on pe.id = v.punto_entrega_id
left join perfiles pf on pf.id = v.vendedor
group by v.id, pe.nombre, pf.nombre;

-- Entradas de stock (recargas): cada compra recibida
create or replace view v_recargas with (security_invoker = true) as
select c.id, c.fecha, c.producto_id, p.nombre as producto, c.cantidad, c.costo_unitario,
       c.cantidad * c.costo_unitario as total, coalesce(pr.nombre, c.proveedor) as proveedor, c.orden_id
from compras c
join productos p on p.id = c.producto_id
left join proveedores pr on pr.id = c.proveedor_id;

-- Rendimiento por producto (todas las ventas no anuladas)
create or replace view v_rendimiento_productos with (security_invoker = true) as
select p.id, p.nombre, p.stock, p.precio_costo, p.precio_venta, cat.nombre as categoria,
       coalesce(sum(vi.cantidad) filter (where v.estado <> 'anulada'), 0) as unidades_vendidas,
       coalesce(sum(vi.cantidad * vi.precio_unitario) filter (where v.estado <> 'anulada'), 0) as ingresos,
       coalesce(sum(vi.cantidad * (vi.precio_unitario - vi.costo_unitario)) filter (where v.estado <> 'anulada'), 0) as ganancia,
       max(v.fecha) filter (where v.estado <> 'anulada') as ultima_venta
from productos p
left join categorias cat on cat.id = p.categoria_id
left join venta_items vi on vi.producto_id = p.id
left join ventas v on v.id = vi.venta_id
group by p.id, cat.nombre;

-- ---------- Permisos ----------
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function solicitar_correccion(bigint, text), anular_venta(bigint, text), rechazar_correccion(bigint) to authenticated;
revoke execute on function solicitar_correccion(bigint, text), anular_venta(bigint, text), rechazar_correccion(bigint) from anon, public;
-- La tienda pública puede leer las nuevas columnas de la ficha
grant select (caracteristicas, garantia) on productos to anon;

-- ===================== 04_tienda.sql =====================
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

-- ===================== 05_perfil.sql =====================
-- HansTeck 05: cada usuario del equipo puede cambiar su propio nombre (el que sale en "Hola, ...").
-- Ejecutar después de 04_tienda.sql. No borra datos. Se puede ejecutar más de una vez.
create or replace function cambiar_mi_nombre(p_nombre text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(trim(p_nombre), '') = '' then raise exception 'Escribe un nombre'; end if;
  update perfiles set nombre = left(trim(p_nombre), 60) where id = auth.uid() and activo;
end $$;

revoke execute on function cambiar_mi_nombre(text) from anon, public;
grant execute on function cambiar_mi_nombre(text) to authenticated;
