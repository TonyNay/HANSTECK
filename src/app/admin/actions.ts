"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { PUEDE } from "@/lib/permisos";
import { exigirRol } from "@/lib/sesion";

const num = (v: FormDataEntryValue | null) => (v === null || v === "" ? null : Number(v));
const txt = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() ? v.trim() : null);

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function guardarProducto(formData: FormData) {
  await exigirRol(PUEDE.editarProductos);
  const supabase = await crearClienteServidor();
  const id = num(formData.get("id"));
  const nombre = String(formData.get("nombre") ?? "").trim();
  if (!nombre) throw new Error("El nombre es obligatorio");

  let imagen_url = txt(formData.get("imagen_url_actual"));
  const archivo = formData.get("imagen");
  if (archivo instanceof File && archivo.size > 0) {
    const ext = archivo.name.split(".").pop() || "jpg";
    const ruta = `${slugify(nombre)}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("productos").upload(ruta, archivo, { contentType: archivo.type });
    if (error) throw new Error("No se pudo subir la foto: " + error.message);
    imagen_url = supabase.storage.from("productos").getPublicUrl(ruta).data.publicUrl;
  }

  const datos = {
    nombre,
    descripcion: txt(formData.get("descripcion")),
    marca: txt(formData.get("marca")),
    categoria_id: num(formData.get("categoria_id")),
    ...(formData.has("precio_costo") ? { precio_costo: num(formData.get("precio_costo")) ?? 0 } : {}),
    ...(formData.has("precio_venta") ? { precio_venta: num(formData.get("precio_venta")) ?? 0, precio_antes: num(formData.get("precio_antes")) } : {}),
    stock_minimo: num(formData.get("stock_minimo")) ?? 2,
    activo: formData.get("activo") === "on",
    destacado: formData.get("destacado") === "on",
    imagen_url,
    ...(formData.has("caracteristicas") ? { caracteristicas: txt(formData.get("caracteristicas")), garantia: txt(formData.get("garantia")) } : {}),
    ...(formData.has("codigo_barra") ? { codigo_barra: txt(formData.get("codigo_barra")) } : {}),
    ...(formData.has("proveedor_id") ? { proveedor_id: num(formData.get("proveedor_id")) } : {}),
  };

  if (id) {
    const { error } = await supabase.from("productos").update(datos).eq("id", id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("productos").insert({
      ...datos,
      slug: `${slugify(nombre)}-${Date.now().toString(36)}`,
      stock: num(formData.get("stock")) ?? 0,
    });
    if (error) throw new Error(error.message);
  }
  revalidatePath("/");
  revalidatePath("/admin/productos");
  redirect("/admin/productos");
}

export async function ajustarStock(formData: FormData) {
  await exigirRol(PUEDE.editarProductos);
  const supabase = await crearClienteServidor();
  const id = num(formData.get("id"));
  const stock = num(formData.get("stock"));
  if (id === null || stock === null) return;
  await supabase.from("productos").update({ stock }).eq("id", id);
  revalidatePath("/");
  revalidatePath("/admin/productos");
}

export type ItemVenta = { producto_id: number; cantidad: number; precio_unitario: number };

export async function registrarVenta(datos: {
  items: ItemVenta[];
  canal: string;
  metodo_pago: string;
  punto_entrega_id: number | null;
  cliente_nombre: string;
  cliente_telefono: string;
  notas: string;
  estado: string;
  cliente_id?: number | null;
  reemplaza_venta_id?: number | null;
  pedido_web_id?: number | null;
}): Promise<{ error?: string; id?: number }> {
  try { await exigirRol(["admin", "vendedor"]); } catch (e) { return { error: (e as Error).message }; }
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("registrar_venta", {
    items: datos.items,
    p_canal: datos.canal,
    p_metodo_pago: datos.metodo_pago,
    p_punto_entrega_id: datos.punto_entrega_id,
    p_cliente_nombre: datos.cliente_nombre || null,
    p_cliente_telefono: datos.cliente_telefono || null,
    p_notas: datos.notas || null,
    p_estado: datos.estado,
    ...(datos.cliente_id ? { p_cliente_id: datos.cliente_id } : {}),
  });
  if (error) return { error: error.message };
  if (datos.reemplaza_venta_id) {
    await supabase.from("ventas").update({ reemplaza_venta_id: datos.reemplaza_venta_id }).eq("id", data as number);
  }
  if (datos.pedido_web_id) {
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("pedidos_web")
      .update({ estado: "convertido", venta_id: data as number, atendido_por: user?.id, actualizado_en: new Date().toISOString() })
      .eq("id", datos.pedido_web_id);
  }
  revalidatePath("/");
  revalidatePath("/admin", "layout");
  return { id: data as number };
}

export async function marcarEntregada(formData: FormData) {
  await exigirRol(["admin", "vendedor"]);
  const supabase = await crearClienteServidor();
  await supabase.from("ventas").update({ estado: "entregada" }).eq("id", num(formData.get("id")));
  revalidatePath("/admin", "layout");
}

export async function anularVenta(formData: FormData) {
  await exigirRol(PUEDE.anularVentas);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("anular_venta", { p_venta_id: num(formData.get("id")), p_motivo: txt(formData.get("motivo")) });
  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/admin", "layout");
}

export async function registrarCompra(formData: FormData) {
  await exigirRol(["admin", "almacen"]);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("compras").insert({
    proveedor: txt(formData.get("proveedor")),
    producto_id: num(formData.get("producto_id")),
    cantidad: num(formData.get("cantidad")),
    costo_unitario: num(formData.get("costo_unitario")),
    notas: txt(formData.get("notas")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/admin", "layout");
}

export async function registrarGasto(formData: FormData) {
  await exigirRol(["admin"]);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("gastos").insert({
    fecha: txt(formData.get("fecha")) ?? undefined,
    categoria: txt(formData.get("categoria")) ?? "otros",
    descripcion: txt(formData.get("descripcion")),
    monto: num(formData.get("monto")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin", "layout");
}

export async function eliminarGasto(formData: FormData) {
  await exigirRol(["admin"]);
  const supabase = await crearClienteServidor();
  await supabase.from("gastos").delete().eq("id", num(formData.get("id")));
  revalidatePath("/admin", "layout");
}

export async function solicitarCorreccion(formData: FormData) {
  await exigirRol(["admin", "vendedor"]);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("solicitar_correccion", { p_venta_id: num(formData.get("id")), p_motivo: txt(formData.get("motivo")) ?? "" });
  if (error) throw new Error(error.message);
  revalidatePath("/admin", "layout");
}

export async function rechazarCorreccion(formData: FormData) {
  await exigirRol(PUEDE.anularVentas);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("rechazar_correccion", { p_venta_id: num(formData.get("id")) });
  if (error) throw new Error(error.message);
  revalidatePath("/admin", "layout");
}
