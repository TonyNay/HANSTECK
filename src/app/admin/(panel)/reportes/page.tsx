import Link from "next/link";
import BotonesExportar from "@/components/BotonesExportar";
import { Campo, Encabezado, FilaVacia, Kpi, TablaContenedor } from "@/components/admin/ui";
import { soles } from "@/lib/config";
import { fechaCorta, finDia, hoyLima, inicioDia, inicioMes } from "@/lib/fechas";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { VentaFila } from "@/lib/ventas";

type Col = { titulo: string; clave: string; ancho?: number; formato?: "soles" | "numero"; derecha?: boolean };
type Fila = Record<string, string | number | null>;

const TIPOS = [
  { id: "ventas", t: "Ventas", admin: true },
  { id: "compras", t: "Compras" },
  { id: "recargas", t: "Recargas de stock" },
  { id: "productos", t: "Productos" },
  { id: "stock", t: "Stock bajo" },
];

export default async function Reportes({ searchParams }: { searchParams: Promise<{ tipo?: string; desde?: string; hasta?: string }> }) {
  const perfil = await obtenerPerfil();
  const admin = puede(perfil.rol, PUEDE.verGanancias);
  const sp = await searchParams;
  const tabs = TIPOS.filter((t) => !t.admin || admin);
  const tipo = tabs.some((t) => t.id === sp.tipo) ? sp.tipo! : tabs[0].id;
  const hoy = hoyLima();
  const desde = sp.desde || inicioMes(hoy);
  const hasta = sp.hasta || hoy;
  const conFechas = !["productos", "stock"].includes(tipo);
  const supabase = await crearClienteServidor();

  let kpis: { t: string; v: string; n?: string; tono?: "navy" | "verde" | "rojo" | "ambar" }[] = [];
  let columnas: Col[] = [];
  let filas: Fila[] = [];
  let extra: React.ReactNode = null;

  if (tipo === "ventas") {
    const { data } = await supabase.from("v_ventas_detalle").select("*").gte("fecha", inicioDia(desde)).lt("fecha", finDia(hasta)).order("fecha", { ascending: false });
    const ventas = (data ?? []) as VentaFila[];
    const val = ventas.filter((v) => v.estado !== "anulada");
    const total = val.reduce((s, v) => s + Number(v.total), 0);
    const gan = val.reduce((s, v) => s + Number(v.ganancia), 0);
    const { data: g } = await supabase.from("gastos").select("monto").gte("fecha", desde).lte("fecha", hasta);
    const gastos = (g ?? []).reduce((s, x) => s + Number(x.monto), 0);
    kpis = [{ t: "Ventas netas", v: soles(total), n: `${val.length} operaciones` }, { t: "Utilidad bruta", v: soles(gan), n: total ? `${Math.round((gan / total) * 100)}% de margen` : "", tono: "verde" },
      { t: "Gastos", v: soles(gastos), tono: "rojo" }, { t: "Utilidad neta", v: soles(gan - gastos), tono: "navy" }];
    const agrupar = (k: "metodo_pago" | "canal" | "punto_entrega" | "vendedor_nombre") =>
      Object.entries(val.reduce<Record<string, number>>((a, v) => { const c = String(v[k] ?? "Sin dato"); a[c] = (a[c] ?? 0) + Number(v.total); return a; }, {})).sort((a, b) => b[1] - a[1]);
    extra = (
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {([["Por método de pago", "metodo_pago"], ["Por canal", "canal"], ["Por sede", "punto_entrega"], ["Por vendedor", "vendedor_nombre"]] as const).map(([t, k]) => (
          <div key={k} className="tarjeta text-sm">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">{t}</p>
            {agrupar(k).length === 0 ? <p className="text-slate-400">Sin datos</p> : agrupar(k).map(([c, v]) => (
              <p key={c} className="flex justify-between py-0.5 capitalize"><span>{c}</span><span className="font-semibold">{soles(v)}</span></p>))}
          </div>
        ))}
      </div>
    );
    columnas = [{ titulo: "N°", clave: "id", ancho: 8 }, { titulo: "Fecha", clave: "fecha", ancho: 20 }, { titulo: "Cliente", clave: "cliente", ancho: 24 }, { titulo: "Sede", clave: "sede" }, { titulo: "Vendedor", clave: "vendedor" },
      { titulo: "Pago", clave: "pago" }, { titulo: "Estado", clave: "estado" }, { titulo: "Total", clave: "total", formato: "soles", derecha: true }, { titulo: "Utilidad", clave: "utilidad", formato: "soles", derecha: true }];
    filas = ventas.map((v) => ({ id: v.id, fecha: fechaCorta(v.fecha), cliente: v.cliente_nombre ?? "Público general", sede: v.punto_entrega, vendedor: v.vendedor_nombre, pago: v.metodo_pago, estado: v.estado, total: Number(v.total), utilidad: Number(v.ganancia) }));
  } else if (tipo === "compras") {
    const { data } = await supabase.from("ordenes_compra").select("id, fecha, estado, total, fecha_recepcion, proveedores(nombre), orden_compra_items(cantidad)")
      .gte("fecha", inicioDia(desde)).lt("fecha", finDia(hasta)).order("fecha", { ascending: false });
    const ord = (data ?? []) as unknown as { id: number; fecha: string; estado: string; total: number; fecha_recepcion: string | null; proveedores: { nombre: string } | null; orden_compra_items: { cantidad: number }[] }[];
    const rec = ord.filter((o) => o.estado === "recibida");
    kpis = [{ t: "Total comprado", v: soles(rec.reduce((s, o) => s + Number(o.total), 0)), n: `${rec.length} pedidos recibidos` },
      { t: "Por recibir", v: soles(ord.filter((o) => o.estado === "solicitada").reduce((s, o) => s + Number(o.total), 0)), tono: "ambar" },
      { t: "Unidades compradas", v: String(rec.reduce((s, o) => s + o.orden_compra_items.reduce((a, i) => a + i.cantidad, 0), 0)) },
      { t: "Proveedores", v: String(new Set(rec.map((o) => o.proveedores?.nombre)).size) }];
    columnas = [{ titulo: "N°", clave: "id", ancho: 8 }, { titulo: "Fecha", clave: "fecha", ancho: 20 }, { titulo: "Proveedor", clave: "proveedor", ancho: 26 }, { titulo: "Unidades", clave: "und", derecha: true },
      { titulo: "Estado", clave: "estado" }, { titulo: "Recepción", clave: "recepcion", ancho: 20 }, { titulo: "Total", clave: "total", formato: "soles", derecha: true }];
    filas = ord.map((o) => ({ id: o.id, fecha: fechaCorta(o.fecha), proveedor: o.proveedores?.nombre ?? "—", und: o.orden_compra_items.reduce((a, i) => a + i.cantidad, 0), estado: o.estado, recepcion: o.fecha_recepcion ? fechaCorta(o.fecha_recepcion) : "—", total: Number(o.total) }));
  } else if (tipo === "recargas") {
    const { data } = await supabase.from("v_recargas").select("*").gte("fecha", inicioDia(desde)).lt("fecha", finDia(hasta)).order("fecha", { ascending: false });
    const r = (data ?? []) as { id: number; fecha: string; producto: string; cantidad: number; costo_unitario: number; total: number; proveedor: string | null; orden_id: number | null }[];
    kpis = [{ t: "Ingresos de stock", v: String(r.length), n: "registros" }, { t: "Unidades ingresadas", v: String(r.reduce((s, x) => s + x.cantidad, 0)) },
      { t: "Inversión", v: soles(r.reduce((s, x) => s + Number(x.total), 0)), tono: "navy" }, { t: "Productos distintos", v: String(new Set(r.map((x) => x.producto)).size) }];
    columnas = [{ titulo: "Fecha", clave: "fecha", ancho: 20 }, { titulo: "Producto", clave: "producto", ancho: 30 }, { titulo: "Proveedor", clave: "proveedor", ancho: 22 }, { titulo: "Pedido", clave: "orden" },
      { titulo: "Cantidad", clave: "cantidad", derecha: true }, { titulo: "Costo unit.", clave: "costo", formato: "soles", derecha: true }, { titulo: "Total", clave: "total", formato: "soles", derecha: true }];
    filas = r.map((x) => ({ fecha: fechaCorta(x.fecha), producto: x.producto, proveedor: x.proveedor ?? "—", orden: x.orden_id ? `#${x.orden_id}` : "Directa", cantidad: x.cantidad, costo: Number(x.costo_unitario), total: Number(x.total) }));
  } else if (tipo === "productos") {
    const { data } = await supabase.from("v_rendimiento_productos").select("*").order("unidades_vendidas", { ascending: false });
    const r = (data ?? []) as { id: number; nombre: string; categoria: string | null; stock: number; precio_costo: number; precio_venta: number; unidades_vendidas: number; ingresos: number; ganancia: number; ultima_venta: string | null }[];
    kpis = [{ t: "Productos", v: String(r.length) }, { t: "Con ventas", v: String(r.filter((x) => x.unidades_vendidas > 0).length) },
      { t: "Sin ventas", v: String(r.filter((x) => x.unidades_vendidas === 0).length), tono: "ambar" }, { t: "Ingresos históricos", v: soles(r.reduce((s, x) => s + Number(x.ingresos), 0)), tono: "navy" }];
    columnas = [{ titulo: "Producto", clave: "nombre", ancho: 30 }, { titulo: "Categoría", clave: "cat" }, { titulo: "Stock", clave: "stock", derecha: true }, { titulo: "Precio", clave: "precio", formato: "soles", derecha: true },
      { titulo: "Und. vendidas", clave: "und", derecha: true }, { titulo: "Ingresos", clave: "ingresos", formato: "soles", derecha: true },
      ...(admin ? [{ titulo: "Utilidad", clave: "utilidad", formato: "soles" as const, derecha: true }] : []), { titulo: "Última venta", clave: "ultima", ancho: 20 }];
    filas = r.map((x) => ({ nombre: x.nombre, cat: x.categoria ?? "—", stock: x.stock, precio: Number(x.precio_venta), und: Number(x.unidades_vendidas), ingresos: Number(x.ingresos), utilidad: Number(x.ganancia), ultima: x.ultima_venta ? fechaCorta(x.ultima_venta) : "—" }));
  } else {
    const { data } = await supabase.from("productos").select("nombre, codigo_barra, stock, stock_minimo, precio_costo, categorias(nombre), proveedores(nombre)").eq("activo", true).order("stock");
    const r = ((data ?? []) as unknown as { nombre: string; codigo_barra: string | null; stock: number; stock_minimo: number; precio_costo: number; categorias: { nombre: string } | null; proveedores: { nombre: string } | null }[]).filter((p) => p.stock <= p.stock_minimo);
    kpis = [{ t: "Agotados", v: String(r.filter((p) => p.stock <= 0).length), tono: "rojo" }, { t: "Stock bajo", v: String(r.filter((p) => p.stock > 0).length), tono: "ambar" },
      { t: "Unidades a reponer", v: String(r.reduce((s, p) => s + Math.max(0, p.stock_minimo * 2 - p.stock), 0)), n: "para llegar al doble del mínimo" }];
    columnas = [{ titulo: "Producto", clave: "nombre", ancho: 30 }, { titulo: "Código", clave: "codigo" }, { titulo: "Categoría", clave: "cat" }, { titulo: "Proveedor", clave: "prov" },
      { titulo: "Stock", clave: "stock", derecha: true }, { titulo: "Mínimo", clave: "min", derecha: true }, { titulo: "Sugerido pedir", clave: "pedir", derecha: true }];
    filas = r.map((p) => ({ nombre: p.nombre, codigo: p.codigo_barra ?? "—", cat: p.categorias?.nombre ?? "—", prov: p.proveedores?.nombre ?? "—", stock: p.stock, min: p.stock_minimo, pedir: Math.max(0, p.stock_minimo * 2 - p.stock) }));
  }

  const mostrar = (c: Col, f: Fila) => (c.formato === "soles" ? soles(Number(f[c.clave] ?? 0)) : f[c.clave] ?? "—");
  const titulo = tabs.find((t) => t.id === tipo)!.t;

  return (
    <div>
      <Encabezado titulo={`Reporte de ${titulo.toLowerCase()}`} descripcion={conFechas ? `Del ${desde} al ${hasta}` : `Al ${hoy}`}>
        <BotonesExportar nombre={`reporte_${tipo}_${conFechas ? `${desde}_${hasta}` : hoy}`} hoja={titulo} columnas={columnas} filas={filas} />
      </Encabezado>
      <p className="mb-3 hidden text-sm print:block">HansTeck · Reporte de {titulo.toLowerCase()} · {conFechas ? `${desde} al ${hasta}` : hoy}</p>
      <div className="no-print mb-4 flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap rounded-md border border-slate-200 bg-white p-0.5">
          {tabs.map((t) => (
            <Link key={t.id} href={`/admin/reportes?tipo=${t.id}&desde=${desde}&hasta=${hasta}`}
              className={`rounded px-3 py-1.5 text-sm font-medium ${tipo === t.id ? "bg-navy text-white" : "text-slate-600 hover:text-slate-900"}`}>{t.t}</Link>
          ))}
        </div>
        {conFechas && (
          <form className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="tipo" value={tipo} />
            <Campo label="Desde"><input type="date" name="desde" defaultValue={desde} className="input py-1.5" /></Campo>
            <Campo label="Hasta"><input type="date" name="hasta" defaultValue={hasta} className="input py-1.5" /></Campo>
            <button className="btn-primario py-1.5">Aplicar</button>
          </form>
        )}
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => <Kpi key={k.t} titulo={k.t} valor={k.v} nota={k.n} tono={k.tono} />)}
      </div>
      {extra}
      <TablaContenedor pie={`${filas.length} registro(s)`}>
        <table className="tabla">
          <thead><tr>{columnas.map((c) => <th key={c.clave} className={c.derecha ? "text-right" : ""}>{c.titulo}</th>)}</tr></thead>
          <tbody>
            {filas.length === 0 && <FilaVacia columnas={columnas.length} />}
            {filas.map((f, i) => <tr key={i}>{columnas.map((c) => <td key={c.clave} className={`${c.derecha ? "text-right" : ""} capitalize-first`}>{mostrar(c, f)}</td>)}</tr>)}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
