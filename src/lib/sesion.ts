import "server-only";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Rol } from "@/lib/permisos";

export type Perfil = { id: string; nombre: string | null; email: string | null; rol: Rol; activo: boolean };

/** Perfil del usuario con login. Si no hay sesión, manda al login. */
export async function obtenerPerfil(): Promise<Perfil> {
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data, error } = await supabase.from("perfiles").select("id, nombre, email, rol, activo").eq("id", user.id).maybeSingle();
  if (data) return data as Perfil;
  // Si aún no se ejecutó la migración 02 (no existe la tabla), todos son admin como en la v1
  const sinTabla = error && (error.code === "42P01" || error.code === "PGRST205");
  return { id: user.id, nombre: user.email ?? null, email: user.email ?? null, rol: sinTabla ? "admin" : "vendedor", activo: Boolean(sinTabla) };
}

/** Para acciones del servidor: corta si el rol no tiene permiso. */
export async function exigirRol(roles: Rol[]) {
  const perfil = await obtenerPerfil();
  if (!perfil.activo || !roles.includes(perfil.rol)) throw new Error("No tienes permiso para hacer esto");
  return perfil;
}
