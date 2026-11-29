import NuevaVenta from "./NuevaVenta";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function Pagina() {
  const supabase = await crearClienteServidor();
  const [prods, pts, clis] = await Promise.all([
    supabase.from("productos").select("id, nombre, precio_venta, stock, codigo_barra").gt("stock", 0).order("nombre"),
    supabase.from("puntos_entrega").select("id, nombre").eq("activo", true),
    supabase.from("clientes").select("id, nombre, telefono, documento").eq("activo", true).order("nombre").limit(500),
  ]);
  return <NuevaVenta productos={prods.data ?? []} puntos={pts.data ?? []} clientes={clis.data ?? []} />;
}
