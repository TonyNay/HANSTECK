import Link from "next/link";
import { Aviso, Estado, Kpi, TablaContenedor } from "@/components/admin/ui";
import { soles } from "@/lib/config";
import { fechaCorta, hoyLima, inicioDia, inicioMes } from "@/lib/fechas";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

type V = { id: number; fecha: string; total: number; ganancia: number; canal: string; estado: string; metodo_pago: string; cliente_nombre: string | null; vendedor_nombre: string | null };

export default async function Inicio({ searchParams }: { searchParams: Promise<{ sin_permiso?: string }> }) {
  const { sin_permiso } = await searchParams;
  const perfil = await obtenerPerfil();
  const admin = puede(perfil.rol, PUEDE.verGanancias);
  const verCostos = puede(perfil.rol, PUEDE.verCostos);
  const supabase = await crearClienteServidor();
  const hoy = hoyLima();
  const hace14 = new Date(new Date(inicioDia(hoy)).getTime() - 13 * 86400000).toISOString();
  const desdeConsulta = hace14 < inicioDia(inicioMes(hoy)) ? hace14 : inicioDia(inicioMes(hoy));

  let qVentas = supabase.from("v_ventas_detalle").select("id, fecha, total, ganancia, canal, estado, metodo_pago, cliente_nombre, vendedor_nombre, vendedor")
    .gte("fecha", desdeConsulta).order("fecha", { ascending: false });
  if (!admin) qVentas = qVentas.eq("vendedor", perfil.id);

  const [ventasR, gastosR, prodsR, topR, caja] = await Promise.all([
    qVentas,
    supabase.from("gastos").select("monto").gte("fecha", inicioMes(hoy)),
    supabase.from("productos").select("id, nombre, stock, stock_minimo, precio_costo").eq("activo", true),
    supabase.from("v_top_productos").select("nombre, unidades, ganancia").order("unidades", { ascending: false }).limit(6),
    supabase.from("turnos_caja").select("id, apertura").eq("usuario", perfil.id).eq("estado", "abierto").maybeSingle(),
  ]);

  const ventas = ((ventasR.data ?? []) as V[]);
  const validas = ventas.filter((v) => v.estado !== "anulada");
  const inicioHoy = new Date(inicioDia(hoy));
  const inicioDelMes = new Date(inicioDia(inicioMes(hoy)));
  const deHoy = validas.filter((v) => new Date(v.fecha) >= inicioHoy);
  const delMes = validas.filter((v) => new Date(v.fecha) >= inicioDelMes);
  const suma = (a: V[], k: "total" | "ganancia") => a.reduce((s, v) => s + Number(v[k]), 0);
  const gastos = (gastosR.data ?? []).reduce((s, g) => s + Number(g.monto), 0);
  const prods = prodsR.data ?? [];
  const stockBajo = prods.filter((p) => p.stock <= p.stock_minimo).sort((a, b) => a.stock - b.stock);
  const inventario = prods.reduce((s, p) => s + Math.max(0, p.stock) * Number(p.precio_costo), 0);
  const pendientes = validas.filter((v) => v.estado === "pendiente").length;

  // Ventas de los últimos 14 días
  const dias = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(inicioHoy.getTime() - (13 - i) * 86400000);
    const fin = new Date(d.getTime() + 86400000);
    const total = validas.filter((v) => { const f = new Date(v.fecha); return f >= d && f < fin; }).reduce((s, v) => s + Number(v.total), 0);
    return { etiqueta: d.toLocaleDateString("es-PE", { timeZone: "America/Lima", day: "2-digit", month: "2-digit" }), total };
  });
  const maximo = Math.max(1, ...dias.map((d) => d.total));

  return (
    <div>
      {sin_permiso && <Aviso tono="ambar">Tu usuario no tiene permiso para esa sección. Pídele al administrador que revise tu rol.</Aviso>}
      <section className="fondo-marca relative mb-5 overflow-hidden rounded-2xl p-5 text-white shadow-xl shadow-navy/20 sm:p-7">
        <span className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-sky-400/25 blur-3xl" />
        <span className="pointer-events-none absolute bottom-0 right-0 h-full w-1/2 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.04))] [mask-image:repeating-linear-gradient(90deg,#000_0_1px,transparent_1px_28px)]" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">Panel principal</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Hola, {(perfil.nombre && perfil.nombre !== perfil.email ? perfil.nombre : "") || "equipo"} <Link href="/admin/perfil" className="align-middle text-xs font-medium text-sky-300/80 hover:text-sky-200" title="Cambiar mi nombre">✎ cambiar</Link></h1>
            <p className="mt-1 text-sm text-white/60 first-letter:uppercase">{new Date().toLocaleDateString("es-PE", { timeZone: "America/Lima", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/ventas/nueva" className="btn-degradado">+ Nueva venta</Link>
            {puede(perfil.rol, ["admin", "almacen"]) && <Link href="/admin/compras/nueva" className="inline-flex items-center rounded-md border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20">+ Nuevo pedido</Link>}
          </div>
        </div>
      </section>

      {!caja.data && puede(perfil.rol, ["admin", "vendedor"]) && (
        <Aviso tono="info">No tienes la caja abierta. <Link href="/admin/caja" className="font-semibold underline">Abrir mi caja</Link> para controlar el efectivo del día.</Aviso>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo={admin ? "Ventas de hoy" : "Mis ventas de hoy"} valor={soles(suma(deHoy, "total"))} nota={`${deHoy.length} operaciones`} />
        <Kpi titulo={admin ? "Ventas del mes" : "Mis ventas del mes"} valor={soles(suma(delMes, "total"))} nota={`${delMes.length} operaciones`} />
        {admin
          ? <Kpi titulo="Utilidad neta del mes" valor={soles(suma(delMes, "ganancia") - gastos)} nota={`Bruta ${soles(suma(delMes, "ganancia"))} · Gastos ${soles(gastos)}`} tono="navy" />
          : <Kpi titulo="Pedidos por entregar" valor={String(pendientes)} tono="navy" />}
        {verCostos
          ? <Kpi titulo="Inventario valorizado" valor={soles(inventario)} nota={`${prods.length} productos activos`} />
          : <Kpi titulo="Productos con stock bajo" valor={String(stockBajo.length)} tono={stockBajo.length ? "ambar" : "normal"} />}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="tarjeta lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Ventas de los últimos 14 días</h2>
            <span className="text-xs text-slate-500">{soles(dias.reduce((s, d) => s + d.total, 0))}</span>
          </div>
          <div className="flex h-44 items-end gap-0.5 sm:gap-1.5">
            {dias.map((d, i) => (
              <div key={i} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[10px] font-semibold text-slate-600 opacity-0 transition group-hover:opacity-100">{d.total ? Math.round(d.total) : ""}</span>
                <div className={`w-full rounded-t-md ${i === 13 ? "bg-gradient-to-t from-marca to-sky-400" : "bg-gradient-to-t from-navy to-navy-claro"}`} style={{ height: `${Math.max(2, (d.total / maximo) * 100)}%` }} title={`${d.etiqueta}: ${soles(d.total)}`} />
                <span className="text-[9px] text-slate-400 max-sm:[writing-mode:vertical-rl] max-sm:rotate-180">{d.etiqueta}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="tarjeta">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Stock bajo</h2>
            <Link href="/admin/reportes?tipo=stock" className="text-xs font-medium text-marca">Ver todo</Link>
          </div>
          {stockBajo.length === 0 ? <p className="py-6 text-center text-sm text-slate-400">Todo con stock suficiente.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {stockBajo.slice(0, 7).map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2">
                  <Link href={`/admin/productos/${p.id}`} className="truncate pr-2 hover:text-marca">{p.nombre}</Link>
                  <Estado valor={p.stock <= 0 ? "agotado" : "bajo"} texto={p.stock <= 0 ? "Agotado" : `${p.stock} und.`} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Últimas ventas</h2>
            <Link href="/admin/ventas" className="text-xs font-medium text-marca">Ver listado</Link>
          </div>
          <TablaContenedor>
            <table className="tabla">
              <thead><tr><th>N°</th><th>Fecha</th><th>Cliente</th><th>Pago</th><th>Estado</th><th className="text-right">Total</th></tr></thead>
              <tbody>
                {ventas.slice(0, 8).map((v) => (
                  <tr key={v.id}>
                    <td className="font-semibold">#{v.id}</td>
                    <td>{fechaCorta(v.fecha)}</td>
                    <td>{v.cliente_nombre ?? "Público general"}</td>
                    <td className="capitalize">{v.metodo_pago}</td>
                    <td><Estado valor={v.estado} /></td>
                    <td className="text-right font-semibold">{soles(v.total)}</td>
                  </tr>
                ))}
                {ventas.length === 0 && <tr><td colSpan={6} className="!py-8 text-center !text-slate-400">Aún no hay ventas.</td></tr>}
              </tbody>
            </table>
          </TablaContenedor>
        </section>
        <section className="tarjeta">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">Productos más vendidos</h2>
          {(topR.data ?? []).length === 0 ? <p className="py-6 text-center text-sm text-slate-400">Aún no hay ventas.</p> : (
            <ol className="space-y-2 text-sm">
              {(topR.data ?? []).map((p, i) => (
                <li key={p.nombre} className="flex items-center gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded bg-slate-100 text-xs font-bold text-slate-600">{i + 1}</span>
                  <span className="flex-1 truncate">{p.nombre}</span>
                  <span className="text-xs text-slate-500">{p.unidades} und.{admin && ` · ${soles(p.ganancia)}`}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
