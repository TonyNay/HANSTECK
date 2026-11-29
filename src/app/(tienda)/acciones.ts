"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseConfigurado } from "@/lib/config";
import { crearClienteServidor } from "@/lib/supabase/server";

export async function crearPedidoWeb(datos: {
  items: { producto_id: number; cantidad: number }[];
  nombre: string; telefono: string; punto_entrega_id: number | null; metodo_pago: string; notas: string;
}): Promise<{ id?: number; error?: string }> {
  if (!supabaseConfigurado) return { error: "sin-conexion" };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("crear_pedido_web", {
    p_items: datos.items.slice(0, 30).map((i) => ({ producto_id: i.producto_id, cantidad: i.cantidad })),
    p_nombre: datos.nombre,
    p_telefono: datos.telefono || null,
    p_punto_entrega_id: datos.punto_entrega_id,
    p_metodo_pago: datos.metodo_pago,
    p_notas: datos.notas || null,
  });
  if (error) return { error: error.message };
  return { id: data as number };
}

export async function guardarMiCuenta(formData: FormData) {
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/cuenta/ingresar");
  const t = (k: string) => String(formData.get(k) ?? "").trim().slice(0, 120) || null;
  await supabase.from("cuentas_clientes").update({ nombre: t("nombre"), telefono: t("telefono") }).eq("id", user.id);
  revalidatePath("/cuenta");
}

export async function salirCuenta() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/");
}
