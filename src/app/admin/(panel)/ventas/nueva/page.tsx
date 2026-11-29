import NuevaVenta from "./NuevaVenta";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function Pagina() {
  const supabase = await crearClienteServidor();
  const [prods, pts] = await Promise.all([
    supabase.from("productos").select("id, nombre, precio_venta, stock").gt("stock", 0).order("nombre"),
    supabase.from("puntos_entrega").select("id, nombre").eq("activo", true),
  ]);
  return <NuevaVenta productos={prods.data ?? []} puntos={pts.data ?? []} />;
}
