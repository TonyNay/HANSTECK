import Link from "next/link";
import { anularOrden, recibirOrden } from "../../acciones-gestion";
import { Aviso, Campo, Encabezado, Estado, Filtros, FilaVacia, Kpi, TablaContenedor } from "@/components/admin/ui";
import { soles } from "@/lib/config";
import { fechaCorta, finDia, hoyLima, inicioDia } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";

type Orden = {
  id: number; fecha: string; estado: string; total: number; fecha_recepcion: string | null; notas: string | null; proveedor_id: number | null;
  proveedores: { nombre: string } | null;
  orden_compra_items: { cantidad: number; costo_unitario: number; productos: { nombre: string } | null }[];
};

export default async function Pedidos({ searchParams }: { searchParams: Promise<{ estado?: string; desde?: string; hasta?: string; proveedor?: string }> }) {
  const f = await searchParams;
  const hoy = hoyLima();
  const desde = f.desde || new Date(new Date(inicioDia(hoy)).getTime() - 89 * 86400000).toISOString().slice(0, 10);
  const hasta = f.hasta || hoy;
  const supabase = await crearClienteServidor();
  let q = supabase.from("ordenes_compra")
    .select("id, fecha, estado, total, fecha_recepcion, notas, proveedor_id, proveedores(nombre), orden_compra_items(cantidad, costo_unitario, productos(nombre))")
    .gte("fecha", inicioDia(desde)).lt("fecha", finDia(hasta)).order("fecha", { ascending: false }).limit(300);
  if (f.estado) q = q.eq("estado", f.estado);
  if (f.proveedor) q = q.eq("proveedor_id", Number(f.proveedor));
  const [{ data }, { data: provs }] = await Promise.all([q, supabase.from("proveedores").select("id, nombre").order("nombre")]);
  const ordenes = (data ?? []) as unknown as Orden[];
  const porRecibir = ordenes.filter((o) => o.estado === "solicitada");
  const recibidas = ordenes.filter((o) => o.estado === "recibida");

  return (
    <div>
      <Encabezado titulo="Pedidos a proveedores" descripcion="Órdenes de compra. El stock sube recién cuando el pedido se marca como recibido.">
        <Link href="/admin/compras/nueva" className="btn-azul">+ Nuevo pedido</Link>
      </Encabezado>
      {porRecibir.length > 0 && <Aviso tono="ambar">{porRecibir.length} pedido(s) por recibir por {soles(porRecibir.reduce((s, o) => s + Number(o.total), 0))}.</Aviso>}

      <Filtros limpiar="/admin/compras">
        <Campo label="Desde"><input type="date" name="desde" defaultValue={desde} className="input" /></Campo>
        <Campo label="Hasta"><input type="date" name="hasta" defaultValue={hasta} className="input" /></Campo>
        <Campo label="Estado"><select name="estado" defaultValue={f.estado ?? ""} className="input"><option value="">Todos</option><option value="solicitada">Por recibir</option><option value="recibida">Recibido</option><option value="anulada">Anulado</option></select></Campo>
        <Campo label="Proveedor"><select name="proveedor" defaultValue={f.proveedor ?? ""} className="input"><option value="">Todos</option>{(provs ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></Campo>
      </Filtros>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi titulo="Comprado (recibido)" valor={soles(recibidas.reduce((s, o) => s + Number(o.total), 0))} nota={`${recibidas.length} pedidos`} />
        <Kpi titulo="Por recibir" valor={soles(porRecibir.reduce((s, o) => s + Number(o.total), 0))} nota={`${porRecibir.length} pedidos`} tono={porRecibir.length ? "ambar" : "normal"} />
        <Kpi titulo="Unidades recibidas" valor={String(recibidas.reduce((s, o) => s + o.orden_compra_items.reduce((a, i) => a + i.cantidad, 0), 0))} />
      </div>

      <TablaContenedor pie={`${ordenes.length} pedido(s)`}>
        <table className="tabla">
          <thead><tr><th>N°</th><th>Fecha</th><th>Proveedor</th><th>Detalle</th><th className="text-right">Total</th><th>Estado</th><th>Recepción</th><th>Acciones</th></tr></thead>
          <tbody>
            {ordenes.length === 0 && <FilaVacia columnas={8} />}
            {ordenes.map((o) => (
              <tr key={o.id} className={o.estado === "anulada" ? "opacity-60" : ""}>
                <td className="font-semibold">#{o.id}</td>
                <td>{fechaCorta(o.fecha)}</td>
                <td>{o.proveedores?.nombre ?? "—"}</td>
                <td className="!whitespace-normal">
                  <details><summary className="cursor-pointer text-xs text-marca">{o.orden_compra_items.length} producto(s) · {o.orden_compra_items.reduce((a, i) => a + i.cantidad, 0)} und.</summary>
                    <ul className="mt-1 space-y-0.5 text-xs">{o.orden_compra_items.map((i, k) => <li key={k}>{i.cantidad} × {i.productos?.nombre} a {soles(i.costo_unitario)}</li>)}</ul>
                    {o.notas && <p className="mt-1 text-xs text-slate-500">{o.notas}</p>}
                  </details>
                </td>
                <td className="text-right font-semibold">{soles(o.total)}</td>
                <td><Estado valor={o.estado} texto={o.estado === "solicitada" ? "Por recibir" : o.estado} /></td>
                <td>{o.fecha_recepcion ? fechaCorta(o.fecha_recepcion) : "—"}</td>
                <td>
                  {o.estado === "solicitada" && (
                    <div className="flex gap-2">
                      <form action={recibirOrden}><input type="hidden" name="id" value={o.id} /><button className="btn-azul px-3 py-1.5 text-xs">Recibir</button></form>
                      <form action={anularOrden}><input type="hidden" name="id" value={o.id} /><button className="btn-peligro">Anular</button></form>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
