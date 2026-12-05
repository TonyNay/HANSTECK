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
