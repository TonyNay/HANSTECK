import { notFound } from "next/navigation";
import BotonImprimir from "./BotonImprimir";
import { NEGOCIO, soles } from "@/lib/config";
import { fechaCorta } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Ticket de venta para impresora térmica de 80 mm (o para enviar como foto/PDF)
export default async function Ticket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: v } = await supabase
    .from("ventas")
    .select("id, fecha, total, metodo_pago, estado, cliente_nombre, cliente_telefono, venta_items(cantidad, precio_unitario, productos(nombre))")
    .eq("id", id)
    .maybeSingle();
  if (!v) notFound();
  const items = v.venta_items as unknown as { cantidad: number; precio_unitario: number; productos: { nombre: string } | null }[];

  return (
    <main className="mx-auto max-w-[80mm] bg-white p-4 font-mono text-xs text-black print:p-0">
      <style>{`@page { size: 80mm auto; margin: 4mm; } body { background: #fff; }`}</style>
      <div className="text-center">
        <p className="text-base font-bold">{NEGOCIO.nombre}</p>
        <p>{NEGOCIO.ciudad}</p>
        <p>WhatsApp: {NEGOCIO.whatsapp.replace(/^51/, "")}</p>
        <p className="mt-2">NOTA DE VENTA N° {String(v.id).padStart(6, "0")}</p>
        <p>{fechaCorta(v.fecha)}</p>
        {v.estado === "anulada" && <p className="mt-1 font-bold">*** ANULADA ***</p>}
      </div>
      {v.cliente_nombre && <p className="mt-2">Cliente: {v.cliente_nombre}{v.cliente_telefono && ` (${v.cliente_telefono})`}</p>}
      <div className="my-2 border-y border-dashed border-black py-1">
        {items.map((it, i) => (
          <div key={i} className="py-0.5">
            <p>{it.productos?.nombre}</p>
            <p className="flex justify-between"><span>{it.cantidad} x {soles(it.precio_unitario)}</span><span>{soles(it.cantidad * it.precio_unitario)}</span></p>
          </div>
        ))}
      </div>
      <p className="flex justify-between text-sm font-bold"><span>TOTAL</span><span>{soles(v.total)}</span></p>
      <p className="capitalize">Pago: {v.metodo_pago}</p>
      <p className="mt-3 text-center">¡Gracias por tu compra!</p>
      {NEGOCIO.pieTicket && <p className="text-center">{NEGOCIO.pieTicket}</p>}
      <p className="mt-1 text-center text-[10px]">Documento interno, no válido como comprobante de pago SUNAT.</p>
      <BotonImprimir />
    </main>
  );
}
