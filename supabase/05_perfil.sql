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
