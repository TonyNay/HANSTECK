"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Rol } from "@/lib/permisos";
import { exigirRol } from "@/lib/sesion";

const num = (v: FormDataEntryValue | null) => (v === null || v === "" ? null : Number(v));
const txt = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() ? v.trim() : null);

// ---------- Clientes y proveedores ----------
type Directorio = "clientes" | "proveedores";
const ROLES_DIRECTORIO: Record<Directorio, Rol[]> = {
  clientes: ["admin", "vendedor"],
  proveedores: ["admin", "almacen"],
};

export async function guardarContacto(tabla: Directorio, formData: FormData) {
  await exigirRol(ROLES_DIRECTORIO[tabla]);
  const supabase = await crearClienteServidor();
  const id = num(formData.get("id"));
  const nombre = txt(formData.get("nombre"));
  if (!nombre) throw new Error("El nombre es obligatorio");
  const datos: Record<string, string | null> = {
    nombre,
    telefono: txt(formData.get("telefono")),
    email: txt(formData.get("email")),
    direccion: txt(formData.get("direccion")),
    [tabla === "clientes" ? "documento" : "ruc"]: txt(formData.get("documento")),
  };
  const { error } = id
    ? await supabase.from(tabla).update(datos).eq("id", id)
    : await supabase.from(tabla).insert(datos);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/${tabla}`);
  redirect(`/admin/${tabla}`);
}

export async function cambiarEstadoContacto(tabla: Directorio, formData: FormData) {
  await exigirRol(ROLES_DIRECTORIO[tabla]);
  const supabase = await crearClienteServidor();
  await supabase.from(tabla).update({ activo: formData.get("activo") === "true" }).eq("id", num(formData.get("id")));
  revalidatePath(`/admin/${tabla}`);
}

/** Crea un cliente rápido desde la pantalla de venta. */
export async function crearClienteRapido(nombre: string, telefono: string, documento: string) {
  await exigirRol(["admin", "vendedor"]);
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("clientes")
    .insert({ nombre: nombre.trim(), telefono: telefono.trim() || null, documento: documento.trim() || null })
    .select("id, nombre, telefono, documento")
    .single();
  if (error) return { error: error.message };
  return { cliente: data };
}

// ---------- Órdenes de compra ----------
export type ItemOrden = { producto_id: number; cantidad: number; costo_unitario: number };

export async function crearOrden(datos: { proveedor_id: number | null; notas: string; items: ItemOrden[]; recibida: boolean }) {
  try { await exigirRol(["admin", "almacen"]); } catch (e) { return { error: (e as Error).message }; }
  if (datos.items.length === 0) return { error: "Agrega al menos un producto" };
  const supabase = await crearClienteServidor();
  const total = datos.items.reduce((s, i) => s + i.cantidad * i.costo_unitario, 0);
  const { data: orden, error } = await supabase
    .from("ordenes_compra")
    .insert({ proveedor_id: datos.proveedor_id, notas: datos.notas || null, total })
    .select("id")
    .single();
  if (error) return { error: error.message };
  const { error: e2 } = await supabase.from("orden_compra_items").insert(datos.items.map((i) => ({ ...i, orden_id: orden.id })));
  if (e2) {
    await supabase.from("ordenes_compra").delete().eq("id", orden.id);
    return { error: e2.message };
  }
  if (datos.recibida) {
    const { error: e3 } = await supabase.rpc("recibir_orden", { p_orden_id: orden.id });
    if (e3) return { error: e3.message };
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/");
  return { id: orden.id as number };
}

export async function recibirOrden(formData: FormData) {
  await exigirRol(["admin", "almacen"]);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("recibir_orden", { p_orden_id: num(formData.get("id")) });
  if (error) throw new Error(error.message);
  revalidatePath("/admin", "layout");
  revalidatePath("/");
}

export async function anularOrden(formData: FormData) {
  await exigirRol(["admin", "almacen"]);
  const supabase = await crearClienteServidor();
  await supabase.from("ordenes_compra").update({ estado: "anulada" }).eq("id", num(formData.get("id"))).eq("estado", "solicitada");
  revalidatePath("/admin/compras");
}

// ---------- Caja ----------
export async function abrirTurno(formData: FormData) {
  await exigirRol(["admin", "vendedor"]);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("turnos_caja").insert({ monto_inicial: num(formData.get("monto_inicial")) ?? 0 });
  if (error) throw new Error(error.code === "23505" ? "Ya tienes una caja abierta" : error.message);
  revalidatePath("/admin/caja");
}

export async function movimientoCaja(formData: FormData) {
  await exigirRol(["admin", "vendedor"]);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("movimientos_caja").insert({
    turno_id: num(formData.get("turno_id")),
    tipo: formData.get("tipo") === "ingreso" ? "ingreso" : "egreso",
    monto: num(formData.get("monto")),
    descripcion: txt(formData.get("descripcion")) ?? "Sin detalle",
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/caja");
}

export async function cerrarTurno(formData: FormData) {
  await exigirRol(["admin", "vendedor"]);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("cerrar_turno", {
    p_turno_id: num(formData.get("turno_id")),
    p_monto_real: num(formData.get("monto_real")) ?? 0,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/caja");
}

// ---------- Usuarios ----------
export async function actualizarPerfil(formData: FormData) {
  const yo = await exigirRol(["admin"]);
  const supabase = await crearClienteServidor();
  const id = String(formData.get("id"));
  const rol = String(formData.get("rol")) as Rol;
  const activo = formData.get("activo") === "on";
  if (id === yo.id && (rol !== "admin" || !activo)) throw new Error("No puedes quitarte a ti mismo el rol de administrador");
  const { error } = await supabase.from("perfiles").update({ nombre: txt(formData.get("nombre")), rol, activo }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/usuarios");
}

// ---------- Precios (solo administrador) ----------
export async function guardarPrecios(formData: FormData) {
  await exigirRol(["admin"]);
  const supabase = await crearClienteServidor();
  const cambios: { id: number; precio_venta: number; precio_antes: number | null }[] = [];
  for (const [k, v] of formData.entries()) {
    const m = /^precio_(\d+)$/.exec(k);
    if (!m) continue;
    const id = Number(m[1]);
    const nuevo = num(v);
    const original = num(formData.get(`original_${id}`));
    const antes = num(formData.get(`antes_${id}`));
    const antesOriginal = num(formData.get(`antes_original_${id}`));
    if (nuevo !== null && (nuevo !== original || antes !== antesOriginal)) cambios.push({ id, precio_venta: nuevo, precio_antes: antes });
  }
  for (const c of cambios) {
    const { error } = await supabase.from("productos").update({ precio_venta: c.precio_venta, precio_antes: c.precio_antes }).eq("id", c.id);
    if (error) throw new Error(error.message);
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
}

// ---------- Categorías ----------
export async function guardarCategoria(formData: FormData) {
  await exigirRol(["admin", "almacen"]);
  const supabase = await crearClienteServidor();
  const id = num(formData.get("id"));
  const datos = { nombre: txt(formData.get("nombre")) ?? "", orden: num(formData.get("orden")) ?? 0 };
  if (!datos.nombre) throw new Error("El nombre es obligatorio");
  const { error } = id ? await supabase.from("categorias").update(datos).eq("id", id) : await supabase.from("categorias").insert(datos);
  if (error) throw new Error(error.code === "23505" ? "Ya existe una categoría con ese nombre" : error.message);
  revalidatePath("/admin/inventario/categorias");
  revalidatePath("/", "layout");
}

export async function eliminarCategoria(formData: FormData) {
  await exigirRol(["admin", "almacen"]);
  const supabase = await crearClienteServidor();
  await supabase.from("categorias").delete().eq("id", num(formData.get("id")));
  revalidatePath("/admin/inventario/categorias");
  revalidatePath("/", "layout");
}

// ---------- Sedes / puntos de entrega ----------
export async function guardarSede(formData: FormData) {
  await exigirRol(["admin"]);
  const supabase = await crearClienteServidor();
  const id = num(formData.get("id"));
  const datos = { nombre: txt(formData.get("nombre")) ?? "", referencia: txt(formData.get("referencia")), activo: formData.get("activo") !== "false" };
  if (!datos.nombre) throw new Error("El nombre es obligatorio");
  const { error } = id ? await supabase.from("puntos_entrega").update(datos).eq("id", id) : await supabase.from("puntos_entrega").insert(datos);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/sedes");
  revalidatePath("/", "layout");
}

// ---------- Pedidos de la tienda web ----------
export async function cambiarEstadoPedidoWeb(formData: FormData) {
  await exigirRol(["admin", "vendedor"]);
  const estado = txt(formData.get("estado"));
  if (!estado || !["nuevo", "confirmado", "cancelado"].includes(estado)) return;
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from("pedidos_web").update({ estado, atendido_por: user?.id, actualizado_en: new Date().toISOString() })
    .eq("id", num(formData.get("id"))).neq("estado", "convertido");
  revalidatePath("/admin", "layout");
}

// ---------- Promociones y destacados ----------
export async function ponerOferta(formData: FormData) {
  await exigirRol(["admin"]);
  const id = num(formData.get("id"));
  const oferta = num(formData.get("precio_oferta"));
  const supabase = await crearClienteServidor();
  const { data: p } = await supabase.from("productos").select("precio_venta, precio_antes").eq("id", id).maybeSingle();
  if (!p || oferta === null || oferta <= 0) return;
  const normal = Number(p.precio_antes ?? p.precio_venta);
  if (oferta >= normal) throw new Error("El precio de oferta debe ser menor al precio normal");
  const { error } = await supabase.from("productos").update({ precio_venta: oferta, precio_antes: normal }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

export async function quitarOferta(formData: FormData) {
  await exigirRol(["admin"]);
  const id = num(formData.get("id"));
  const supabase = await crearClienteServidor();
  const { data: p } = await supabase.from("productos").select("precio_antes").eq("id", id).maybeSingle();
  if (!p?.precio_antes) return;
  const { error } = await supabase.from("productos").update({ precio_venta: p.precio_antes, precio_antes: null }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

export async function cambiarDestacado(formData: FormData) {
  await exigirRol(["admin"]);
  const supabase = await crearClienteServidor();
  await supabase.from("productos").update({ destacado: formData.get("destacado") === "1" }).eq("id", num(formData.get("id")));
  revalidatePath("/", "layout");
}

// ---------- Mi perfil: el nombre con el que el sistema saluda ----------
export async function cambiarMiNombre(formData: FormData) {
  const yo = await exigirRol(["admin", "vendedor", "almacen"]);
  const nombre = (txt(formData.get("nombre")) ?? "").slice(0, 60);
  if (!nombre) redirect("/admin/perfil?error=1");
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("cambiar_mi_nombre", { p_nombre: nombre });
  // Si aún no se ejecutó 05_perfil.sql, el administrador igual puede guardarlo directamente
  if (error) {
    const r = await supabase.from("perfiles").update({ nombre }).eq("id", yo.id);
    if (r.error) redirect("/admin/perfil?error=2");
  }
  revalidatePath("/admin", "layout");
  redirect("/admin/perfil?ok=1");
}
