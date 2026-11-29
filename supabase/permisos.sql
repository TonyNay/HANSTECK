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
