import NuevaVenta from "./NuevaVenta";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function Pagina({ searchParams }: { searchParams: Promise<{ desde_venta?: string; reemplaza?: string; pedido_web?: string }> }) {
  const { desde_venta, reemplaza, pedido_web } = await searchParams;
  const supabase = await crearClienteServidor();
  const [prods, pts, clis, base] = await Promise.all([
    supabase.from("productos").select("id, nombre, precio_venta, stock, codigo_barra, imagen_url, categorias(nombre)").eq("activo", true).order("nombre"),
    supabase.from("puntos_entrega").select("id, nombre").eq("activo", true).order("nombre"),
    supabase.from("clientes").select("id, nombre, telefono, documento").eq("activo", true).order("nombre").limit(1000),
    desde_venta
      ? supabase.from("ventas").select("id, estado, canal, metodo_pago, punto_entrega_id, cliente_id, cliente_nombre, cliente_telefono, notas, venta_items(producto_id, cantidad, precio_unitario)").eq("id", desde_venta).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  // Pedido hecho en la tienda web: se carga como base de la venta
  type PedidoWeb = { id: number; nombre: string; telefono: string | null; punto_entrega_id: number | null; metodo_pago: string | null; notas: string | null; estado: string; items: { producto_id: number; cantidad: number; precio: number }[] };
  let pedido: PedidoWeb | null = null;
  if (pedido_web && !desde_venta) {
    const { data } = await supabase.from("pedidos_web").select("id, nombre, telefono, punto_entrega_id, metodo_pago, notas, estado, items").eq("id", pedido_web).maybeSingle();
    if (data && (data.estado === "nuevo" || data.estado === "confirmado")) pedido = data as PedidoWeb;
  }
  const pago = (m: string | null) => { const x = (m ?? "").toLowerCase(); return ["yape", "plin", "efectivo", "tarjeta", "transferencia"].includes(x) ? x : "otro"; };
  const baseWeb = pedido && {
    id: pedido.id, estado: "web", canal: "web", metodo_pago: pago(pedido.metodo_pago), punto_entrega_id: pedido.punto_entrega_id, cliente_id: null,
    cliente_nombre: pedido.nombre, cliente_telefono: pedido.telefono,
    notas: [`Pedido web W-${pedido.id}`, pedido.notas].filter(Boolean).join(" · "),
    venta_items: pedido.items.map((i) => ({ producto_id: i.producto_id, cantidad: i.cantidad, precio_unitario: i.precio })),
  };
  return (
    <NuevaVenta
      productos={(prods.data ?? []) as never}
      puntos={pts.data ?? []}
      clientes={clis.data ?? []}
      base={(baseWeb ?? base.data) as never}
      pedidoWeb={pedido?.id ?? null}
      reemplaza={Boolean(reemplaza) && base.data?.estado === "anulada"}
    />
  );
}
