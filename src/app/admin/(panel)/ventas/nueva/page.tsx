import NuevaVenta from "./NuevaVenta";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function Pagina({ searchParams }: { searchParams: Promise<{ desde_venta?: string; reemplaza?: string }> }) {
  const { desde_venta, reemplaza } = await searchParams;
  const supabase = await crearClienteServidor();
  const [prods, pts, clis, base] = await Promise.all([
    supabase.from("productos").select("id, nombre, precio_venta, stock, codigo_barra, imagen_url, categorias(nombre)").eq("activo", true).order("nombre"),
    supabase.from("puntos_entrega").select("id, nombre").eq("activo", true).order("nombre"),
    supabase.from("clientes").select("id, nombre, telefono, documento").eq("activo", true).order("nombre").limit(1000),
    desde_venta
      ? supabase.from("ventas").select("id, estado, canal, metodo_pago, punto_entrega_id, cliente_id, cliente_nombre, cliente_telefono, notas, venta_items(producto_id, cantidad, precio_unitario)").eq("id", desde_venta).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  return (
    <NuevaVenta
      productos={(prods.data ?? []) as never}
      puntos={pts.data ?? []}
      clientes={clis.data ?? []}
      base={base.data as never}
      reemplaza={Boolean(reemplaza) && base.data?.estado === "anulada"}
    />
  );
}
