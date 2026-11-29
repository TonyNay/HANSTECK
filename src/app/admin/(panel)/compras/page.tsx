import Link from "next/link";
import { anularOrden, recibirOrden } from "../../acciones-gestion";
import { soles } from "@/lib/config";
import { fechaCorta } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";

type Orden = {
  id: number; fecha: string; estado: string; total: number; fecha_recepcion: string | null; notas: string | null;
  proveedores: { nombre: string } | null;
  orden_compra_items: { cantidad: number; costo_unitario: number; productos: { nombre: string } | null }[];
};

const COLOR: Record<string, string> = {
  solicitada: "bg-amber-100 text-amber-800",
  recibida: "bg-green-100 text-green-800",
  anulada: "bg-gray-200 text-gray-500",
};

export default async function Compras() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("ordenes_compra")
    .select("id, fecha, estado, total, fecha_recepcion, notas, proveedores(nombre), orden_compra_items(cantidad, costo_unitario, productos(nombre))")
    .order("fecha", { ascending: false })
    .limit(60);
  const ordenes = (data ?? []) as unknown as Orden[];
  const porRecibir = ordenes.filter((o) => o.estado === "solicitada");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Compras</h1>
        <Link href="/admin/compras/nueva" className="btn-primario">+ Nueva compra</Link>
      </div>
      {porRecibir.length > 0 && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          {porRecibir.length} orden(es) pedidas al proveedor, por recibir. El stock sube recién cuando las marcas como recibidas.
        </p>
      )}
      {ordenes.length === 0 && <p className="tarjeta text-sm text-gray-500">Aún no registras compras.</p>}
      <div className="space-y-2">
        {ordenes.map((o) => (
          <details key={o.id} className="tarjeta p-3 text-sm">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1">
              <span className="min-w-0 flex-1">
                <b>#{o.id} · {soles(o.total)}</b> {o.proveedores?.nombre && <span className="text-gray-600">· {o.proveedores.nombre}</span>}
                <span className="block text-xs text-gray-500">
                  {fechaCorta(o.fecha)} · {o.orden_compra_items.length} producto(s)
                  {o.fecha_recepcion && ` · recibida ${fechaCorta(o.fecha_recepcion)}`}
                </span>
              </span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${COLOR[o.estado]}`}>{o.estado}</span>
            </summary>
            <ul className="mt-3 space-y-1 border-t pt-2">
              {o.orden_compra_items.map((i, k) => (
                <li key={k} className="flex justify-between"><span>{i.cantidad} × {i.productos?.nombre}</span><span>{soles(i.cantidad * i.costo_unitario)}</span></li>
              ))}
            </ul>
            {o.notas && <p className="mt-2 text-xs text-gray-500">{o.notas}</p>}
            {o.estado === "solicitada" && (
              <div className="mt-3 flex gap-2">
                <form action={recibirOrden}><input type="hidden" name="id" value={o.id} /><button className="btn-primario px-3 py-1.5 text-xs">✓ Marcar recibida (suma stock)</button></form>
                <form action={anularOrden}><input type="hidden" name="id" value={o.id} /><button className="btn-secundario px-3 py-1.5 text-xs">Anular</button></form>
              </div>
            )}
          </details>
        ))}
      </div>
    </div>
  );
}
