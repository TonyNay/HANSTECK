import NuevaCompra from "./NuevaCompra";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function Pagina() {
  const supabase = await crearClienteServidor();
  const [prods, provs] = await Promise.all([
    supabase.from("productos").select("id, nombre, precio_costo, stock, codigo_barra").order("nombre"),
    supabase.from("proveedores").select("id, nombre").eq("activo", true).order("nombre"),
  ]);
  return <NuevaCompra productos={prods.data ?? []} proveedores={provs.data ?? []} />;
}
