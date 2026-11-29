import Link from "next/link";
import { soles } from "@/lib/config";
import { hoyLima, inicioDia, inicioMes } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";

type VentaResumen = { fecha: string; total: number; ganancia: number; canal: string; estado: string };

export default async function Resumen({ searchParams }: { searchParams: Promise<{ sin_permiso?: string }> }) {
  const { sin_permiso } = await searchParams;
  const perfil = await obtenerPerfil();
  const verGanancias = puede(perfil.rol, PUEDE.verGanancias);
  const supabase = await crearClienteServidor();
  const hoy = hoyLima();
  const mes = inicioMes(hoy);

  const [ventasMes, gastosMes, productos, top] = await Promise.all([
    supabase.from("v_ventas_detalle").select("fecha, total, ganancia, canal, estado").gte("fecha", inicioDia(mes)).neq("estado", "anulada"),
    supabase.from("gastos").select("monto").gte("fecha", mes),
    supabase.from("productos").select("id, nombre, stock, stock_minimo, precio_costo").eq("activo", true),
    supabase.from("v_top_productos").select("nombre, unidades, ganancia").order("unidades", { ascending: false }).limit(5),
  ]);

  const ventas = (ventasMes.data ?? []) as VentaResumen[];
  const deHoy = ventas.filter((v) => new Date(v.fecha) >= new Date(inicioDia(hoy)));
  const suma = (arr: VentaResumen[], k: "total" | "ganancia") => arr.reduce((s, v) => s + Number(v[k]), 0);
  const gastos = (gastosMes.data ?? []).reduce((s, g) => s + Number(g.monto), 0);
  const gananciaMes = suma(ventas, "ganancia");
  const pendientes = ventas.filter((v) => v.estado === "pendiente").length;

  const prods = productos.data ?? [];
  const stockBajo = prods.filter((p) => p.stock <= p.stock_minimo).sort((a, b) => a.stock - b.stock);
  const inventario = prods.reduce((s, p) => s + Math.max(0, p.stock) * Number(p.precio_costo), 0);

  const porCanal = ventas.reduce<Record<string, number>>((acc, v) => ((acc[v.canal] = (acc[v.canal] ?? 0) + Number(v.total)), acc), {});

  return (
    <div className="space-y-6">
      {sin_permiso && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Tu usuario no tiene permiso para esa sección. Pídele al administrador que cambie tu rol.</p>}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Resumen</h1>
        <Link href="/admin/ventas/nueva" className="btn-primario">➕ Registrar venta</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Vendido hoy" valor={soles(suma(deHoy, "total"))} nota={`${deHoy.length} ventas`} />
        <Kpi titulo="Vendido este mes" valor={soles(suma(ventas, "total"))} nota={`${ventas.length} ventas`} />
        {verGanancias ? (
          <Kpi titulo="Ganancia neta del mes" valor={soles(gananciaMes - gastos)} nota={`${soles(gananciaMes)} bruta − ${soles(gastos)} gastos`} destacado />
        ) : (
          <Kpi titulo="Pedidos por entregar" valor={String(pendientes)} destacado />
        )}
        {puede(perfil.rol, PUEDE.verCostos) ? (
          <Kpi titulo="Inventario (a costo)" valor={soles(inventario)} nota={`${prods.length} productos`} />
        ) : (
          <Kpi titulo="Productos con stock bajo" valor={String(stockBajo.length)} nota={`de ${prods.length} productos`} />
        )}
      </div>

      {pendientes > 0 && (
        <Link href="/admin/ventas" className="block rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tienes {pendientes} pedido(s) pendiente(s) de entrega →
        </Link>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="tarjeta">
          <h2 className="mb-2 font-semibold">⚠️ Stock bajo</h2>
          {stockBajo.length === 0 ? <p className="text-sm text-gray-500">Todo con stock suficiente.</p> : (
            <ul className="space-y-1 text-sm">
              {stockBajo.slice(0, 8).map((p) => (
                <li key={p.id} className="flex justify-between"><span>{p.nombre}</span><span className={p.stock <= 0 ? "font-bold text-red-600" : "text-orange-600"}>{p.stock}</span></li>
              ))}
            </ul>
          )}
        </section>
        <section className="tarjeta">
          <h2 className="mb-2 font-semibold">🏆 Más vendidos</h2>
          {(top.data ?? []).length === 0 ? <p className="text-sm text-gray-500">Aún no hay ventas.</p> : (
            <ul className="space-y-1 text-sm">
              {(top.data ?? []).map((p) => (
                <li key={p.nombre} className="flex justify-between"><span>{p.nombre}</span><span>{p.unidades} u{verGanancias && ` · ${soles(p.ganancia)}`}</span></li>
              ))}
            </ul>
          )}
        </section>
        <section className="tarjeta">
          <h2 className="mb-2 font-semibold">📣 Ventas del mes por canal</h2>
          {Object.keys(porCanal).length === 0 ? <p className="text-sm text-gray-500">Aún no hay ventas.</p> : (
            <ul className="space-y-1 text-sm capitalize">
              {Object.entries(porCanal).sort((a, b) => b[1] - a[1]).map(([c, t]) => (
                <li key={c} className="flex justify-between"><span>{c}</span><span>{soles(t)}</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Kpi({ titulo, valor, nota, destacado }: { titulo: string; valor: string; nota?: string; destacado?: boolean }) {
  return (
    <div className={`tarjeta ${destacado ? "border-marca bg-marca text-white" : ""}`}>
      <p className={`text-xs ${destacado ? "text-white/80" : "text-gray-500"}`}>{titulo}</p>
      <p className="mt-1 text-xl font-bold sm:text-2xl">{valor}</p>
      {nota && <p className={`mt-1 text-xs ${destacado ? "text-white/80" : "text-gray-400"}`}>{nota}</p>}
    </div>
  );
}
