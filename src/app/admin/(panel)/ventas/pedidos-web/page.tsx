import Link from "next/link";
import { cambiarEstadoPedidoWeb } from "../../../acciones-gestion";
import { Aviso, Encabezado, Estado, FilaVacia, Kpi, TablaContenedor } from "@/components/admin/ui";
import { soles } from "@/lib/config";
import { fechaCorta } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";

type Pedido = {
  id: number; creado_en: string; cuenta_id: string | null; nombre: string; telefono: string | null; metodo_pago: string | null; notas: string | null;
  items: { producto_id: number; nombre: string; cantidad: number; precio: number }[]; total: number; estado: string; venta_id: number | null;
  puntos_entrega: { nombre: string } | null;
};

const ESTADOS = [["", "Por atender"], ["nuevo", "Nuevos"], ["confirmado", "Confirmados"], ["convertido", "Convertidos en venta"], ["cancelado", "Cancelados"], ["todos", "Todos"]];
const TEXTO: Record<string, string> = { nuevo: "Nuevo", confirmado: "Confirmado", convertido: "Vendido", cancelado: "Cancelado" };

export default async function PedidosWeb({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const { estado = "" } = await searchParams;
  const supabase = await crearClienteServidor();
  let q = supabase.from("pedidos_web").select("*, puntos_entrega(nombre)").order("creado_en", { ascending: false }).limit(200);
  if (estado === "") q = q.in("estado", ["nuevo", "confirmado"]);
  else if (estado !== "todos") q = q.eq("estado", estado);
  const [{ data, error }, nuevos, confirmados] = await Promise.all([
    q,
    supabase.from("pedidos_web").select("id", { count: "exact", head: true }).eq("estado", "nuevo"),
    supabase.from("pedidos_web").select("id", { count: "exact", head: true }).eq("estado", "confirmado"),
  ]);
  const pedidos = (data ?? []) as Pedido[];
  const wsp = (t: string | null) => (t ? `https://wa.me/${t.replace(/\D/g, "").replace(/^(?!51)(\d{9})$/, "51$1")}` : null);

  return (
    <div>
      <Encabezado titulo="Pedidos de la web" descripcion="Pedidos que los clientes hacen desde la tienda, con cuenta o como invitados." />
      {error && <Aviso tono="rojo">Falta ejecutar <b>04_tienda.sql</b> en Supabase para guardar los pedidos web. ({error.message})</Aviso>}
      <Aviso>
        <b>¿Cómo se atiende?</b> 1) Escribe al cliente por WhatsApp y confirma stock y entrega. 2) Marca <i>Confirmado</i>. 3) Al entregar, toca <i>Registrar venta</i>:
        se abre la venta con los productos cargados y el pedido queda como vendido (el stock baja en ese momento).
      </Aviso>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Nuevos" valor={String(nuevos.count ?? 0)} tono={(nuevos.count ?? 0) > 0 ? "navy" : "normal"} />
        <Kpi titulo="Confirmados" valor={String(confirmados.count ?? 0)} />
      </div>
      <div className="no-print mb-4 flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1 text-sm">
        {ESTADOS.map(([v, t]) => (
          <Link key={v} href={v ? `?estado=${v}` : "?"} className={`rounded-md px-3 py-1.5 ${estado === v ? "bg-navy text-white" : "text-slate-700 hover:bg-slate-100"}`}>{t}</Link>
        ))}
      </div>
      <TablaContenedor pie={`${pedidos.length} pedido(s)`}>
        <table className="tabla">
          <thead><tr><th>N°</th><th>Fecha</th><th>Cliente</th><th>Productos</th><th>Entrega / pago</th><th className="text-right">Total</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            {pedidos.length === 0 && <FilaVacia columnas={8} texto="No hay pedidos en esta vista." />}
            {pedidos.map((p) => (
              <tr key={p.id} className={p.estado === "cancelado" ? "opacity-60" : ""}>
                <td className="font-semibold">W-{p.id}</td>
                <td className="whitespace-nowrap">{fechaCorta(p.creado_en)}</td>
                <td>
                  <p className="font-medium text-slate-900">{p.nombre}</p>
                  <p className="text-xs text-slate-500">{p.telefono ?? "Sin celular"} · {p.cuenta_id ? "Con cuenta" : "Invitado"}</p>
                </td>
                <td className="min-w-48">
                  {p.items.map((i) => <p key={i.producto_id} className="text-xs">{i.cantidad} × {i.nombre}</p>)}
                  {p.notas && <p className="mt-1 text-xs italic text-slate-500">“{p.notas}”</p>}
                </td>
                <td className="text-xs">{p.puntos_entrega?.nombre ?? "Por coordinar"}<br />{p.metodo_pago ?? "—"}</td>
                <td className="text-right font-semibold">{soles(p.total)}</td>
                <td><Estado valor={p.estado} texto={TEXTO[p.estado]} />{p.venta_id && <Link href={`/admin/ticket/${p.venta_id}`} className="mt-1 block text-xs text-marca">Venta #{p.venta_id}</Link>}</td>
                <td>
                  <div className="flex flex-wrap gap-1.5">
                    {wsp(p.telefono) && <a href={wsp(p.telefono)!} target="_blank" rel="noopener" className="btn-wsp px-2 py-1 text-xs">WhatsApp</a>}
                    {(p.estado === "nuevo" || p.estado === "confirmado") && (
                      <>
                        <Link href={`/admin/ventas/nueva?pedido_web=${p.id}`} className="btn-azul px-2 py-1 text-xs">Registrar venta</Link>
                        {p.estado === "nuevo" && (
                          <form action={cambiarEstadoPedidoWeb}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="estado" value="confirmado" /><button className="btn-secundario px-2 py-1 text-xs">Confirmar</button></form>
                        )}
                        <form action={cambiarEstadoPedidoWeb}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="estado" value="cancelado" /><button className="btn-peligro px-2 py-1 text-xs">Cancelar</button></form>
                      </>
                    )}
                    {p.estado === "cancelado" && (
                      <form action={cambiarEstadoPedidoWeb}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="estado" value="nuevo" /><button className="btn-secundario px-2 py-1 text-xs">Reabrir</button></form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
