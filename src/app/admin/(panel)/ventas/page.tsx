import Link from "next/link";
import { anularVenta, marcarEntregada } from "../../actions";
import { soles } from "@/lib/config";
import { fechaCorta } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";

type Venta = {
  id: number; fecha: string; canal: string; metodo_pago: string; estado: string; total: number;
  ganancia: number; unidades: number; cliente_nombre: string | null; punto_entrega: string | null;
};

const COLOR: Record<string, string> = {
  entregada: "bg-green-100 text-green-800",
  pendiente: "bg-amber-100 text-amber-800",
  anulada: "bg-gray-200 text-gray-500 line-through",
};

export default async function Ventas() {
  const perfil = await obtenerPerfil();
  const verGanancia = puede(perfil.rol, PUEDE.verGanancias);
  const puedeAnular = puede(perfil.rol, PUEDE.anularVentas);
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("v_ventas_detalle").select("*").order("fecha", { ascending: false }).limit(100);
  const ventas = (data ?? []) as Venta[];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Ventas</h1>
        <Link href="/admin/ventas/nueva" className="btn-primario">➕ Nueva venta</Link>
      </div>
      {ventas.length === 0 && <p className="tarjeta text-sm text-gray-500">Aún no registras ventas.</p>}
      <div className="space-y-2">
        {ventas.map((v) => (
          <div key={v.id} className="tarjeta flex flex-wrap items-center gap-x-4 gap-y-2 p-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">#{v.id} · {soles(v.total)} {verGanancia && <span className="font-normal text-green-700">(+{soles(v.ganancia)})</span>}</p>
              <p className="text-xs capitalize text-gray-500">
                {fechaCorta(v.fecha)} · {v.unidades} u · {v.canal} · {v.metodo_pago}
                {v.cliente_nombre && ` · ${v.cliente_nombre}`}{v.punto_entrega && ` · ${v.punto_entrega}`}
              </p>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${COLOR[v.estado]}`}>{v.estado}</span>
            {v.estado === "pendiente" && (
              <form action={marcarEntregada}><input type="hidden" name="id" value={v.id} /><button className="btn-secundario px-2 py-1 text-xs">Entregada ✓</button></form>
            )}
            <Link href={`/admin/ticket/${v.id}`} className="px-2 py-1 text-xs text-marca hover:underline">Ticket</Link>
            {puedeAnular && v.estado !== "anulada" && (
              <form action={anularVenta}><input type="hidden" name="id" value={v.id} /><button className="px-2 py-1 text-xs text-red-600 hover:underline">Anular</button></form>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
