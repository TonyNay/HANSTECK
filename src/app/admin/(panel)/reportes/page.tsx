import Link from "next/link";
import BotonesExportar from "@/components/BotonesExportar";
import { soles } from "@/lib/config";
import { fechaCorta, hoyLima, inicioDia, inicioMes } from "@/lib/fechas";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

type Venta = { id: number; fecha: string; canal: string; metodo_pago: string; estado: string; total: number; ganancia: number; unidades: number; cliente_nombre: string | null; vendedor_nombre: string | null };
type Prod = { id: number; nombre: string; codigo_barra: string | null; stock: number; stock_minimo: number; precio_costo: number; precio_venta: number; activo: boolean; categorias: { nombre: string } | null };

const finDia = (f: string) => {
  const d = new Date(inicioDia(f));
  d.setDate(d.getDate() + 1);
  return d.toISOString();
};

export default async function Reportes({ searchParams }: { searchParams: Promise<{ tipo?: string; desde?: string; hasta?: string }> }) {
  const perfil = await obtenerPerfil();
  const verVentas = puede(perfil.rol, PUEDE.verGanancias);
  const sp = await searchParams;
  const tipo = sp.tipo ?? (verVentas ? "ventas" : "inventario");
  const hoy = hoyLima();
  const desde = sp.desde ?? inicioMes(hoy);
  const hasta = sp.hasta ?? hoy;
  const supabase = await crearClienteServidor();

  const tabs = [
    ...(verVentas ? [{ id: "ventas", t: "Ventas" }] : []),
    { id: "inventario", t: "Inventario" },
    { id: "stock", t: "Stock bajo" },
  ];

  let contenido: React.ReactNode = null;

  if (tipo === "ventas" && verVentas) {
    const { data } = await supabase.from("v_ventas_detalle").select("*")
      .gte("fecha", inicioDia(desde)).lt("fecha", finDia(hasta)).order("fecha", { ascending: false });
    const ventas = (data ?? []) as Venta[];
    const validas = ventas.filter((v) => v.estado !== "anulada");
    const total = validas.reduce((s, v) => s + Number(v.total), 0);
    const ganancia = validas.reduce((s, v) => s + Number(v.ganancia), 0);
    const { data: g } = await supabase.from("gastos").select("monto").gte("fecha", desde).lte("fecha", hasta);
    const gastos = (g ?? []).reduce((s, x) => s + Number(x.monto), 0);
    const agrupar = (k: "metodo_pago" | "canal") =>
      Object.entries(validas.reduce<Record<string, number>>((a, v) => ((a[v[k]] = (a[v[k]] ?? 0) + Number(v.total)), a), {})).sort((a, b) => b[1] - a[1]);

    contenido = (
      <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi t="Ventas" v={soles(total)} n={`${validas.length} ventas`} />
          <Kpi t="Ganancia bruta" v={soles(ganancia)} n={total ? `${Math.round((ganancia / total) * 100)}% margen` : ""} />
          <Kpi t="Gastos" v={soles(gastos)} />
          <Kpi t="Ganancia neta" v={soles(ganancia - gastos)} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Grupo titulo="Por método de pago" filas={agrupar("metodo_pago")} />
          <Grupo titulo="Por canal" filas={agrupar("canal")} />
        </div>
        <Tabla
          cabecera={["#", "Fecha", "Cliente", "Canal", "Pago", "Vendedor", "Estado", "Total", "Ganancia"]}
          filas={ventas.map((v) => [v.id, fechaCorta(v.fecha), v.cliente_nombre ?? "—", v.canal, v.metodo_pago, v.vendedor_nombre ?? "—", v.estado, soles(v.total), soles(v.ganancia)])}
        />
        <BotonesExportar nombre={`ventas_${desde}_a_${hasta}`} hoja="Ventas"
          columnas={[{ titulo: "N°", clave: "id", ancho: 8 }, { titulo: "Fecha", clave: "fecha", ancho: 20 }, { titulo: "Cliente", clave: "cliente", ancho: 24 },
            { titulo: "Canal", clave: "canal" }, { titulo: "Pago", clave: "pago" }, { titulo: "Vendedor", clave: "vendedor" }, { titulo: "Estado", clave: "estado" },
            { titulo: "Unidades", clave: "unidades", ancho: 10 }, { titulo: "Total", clave: "total", formato: "soles" }, { titulo: "Ganancia", clave: "ganancia", formato: "soles" }]}
          filas={ventas.map((v) => ({ id: v.id, fecha: fechaCorta(v.fecha), cliente: v.cliente_nombre, canal: v.canal, pago: v.metodo_pago, vendedor: v.vendedor_nombre, estado: v.estado, unidades: Number(v.unidades), total: Number(v.total), ganancia: Number(v.ganancia) }))} />
      </>
    );
  } else {
    const { data } = await supabase.from("productos").select("id, nombre, codigo_barra, stock, stock_minimo, precio_costo, precio_venta, activo, categorias(nombre)").order("nombre");
    let prods = (data ?? []) as unknown as Prod[];
    if (tipo === "stock") prods = prods.filter((p) => p.activo && p.stock <= p.stock_minimo).sort((a, b) => a.stock - b.stock);
    const valorCosto = prods.reduce((s, p) => s + Math.max(0, p.stock) * Number(p.precio_costo), 0);
    const valorVenta = prods.reduce((s, p) => s + Math.max(0, p.stock) * Number(p.precio_venta), 0);
    contenido = (
      <>
        {tipo === "inventario" ? (
          <div className="grid grid-cols-3 gap-3">
            <Kpi t="Unidades en stock" v={String(prods.reduce((s, p) => s + Math.max(0, p.stock), 0))} n={`${prods.length} productos`} />
            <Kpi t="Valor a costo" v={soles(valorCosto)} />
            <Kpi t="Valor a precio de venta" v={soles(valorVenta)} />
          </div>
        ) : (
          <p className="text-sm text-gray-600">{prods.length} producto(s) en o por debajo de su stock mínimo. Úsalo como lista para pedir al proveedor.</p>
        )}
        <Tabla
          cabecera={["Producto", "Categoría", "Código", "Stock", "Mínimo", "Costo", "Precio", "Valor (costo)"]}
          filas={prods.map((p) => [p.nombre, p.categorias?.nombre ?? "—", p.codigo_barra ?? "—", p.stock, p.stock_minimo, soles(p.precio_costo), soles(p.precio_venta), soles(Math.max(0, p.stock) * p.precio_costo)])}
        />
        <BotonesExportar nombre={`${tipo === "stock" ? "stock_bajo" : "inventario"}_${hoy}`} hoja={tipo === "stock" ? "Stock bajo" : "Inventario"}
          columnas={[{ titulo: "Producto", clave: "nombre", ancho: 32 }, { titulo: "Categoría", clave: "categoria" }, { titulo: "Código", clave: "codigo" },
            { titulo: "Stock", clave: "stock", ancho: 9 }, { titulo: "Mínimo", clave: "minimo", ancho: 9 }, { titulo: "Costo", clave: "costo", formato: "soles" },
            { titulo: "Precio", clave: "precio", formato: "soles" }, { titulo: "Valor (costo)", clave: "valor", formato: "soles" }]}
          filas={prods.map((p) => ({ nombre: p.nombre, categoria: p.categorias?.nombre ?? "", codigo: p.codigo_barra ?? "", stock: p.stock, minimo: p.stock_minimo, costo: Number(p.precio_costo), precio: Number(p.precio_venta), valor: Math.max(0, p.stock) * Number(p.precio_costo) }))} />
      </>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold">Reportes</h1>
        <p className="hidden text-sm text-gray-500 print:block">HansTeck · {tipo === "ventas" ? `Ventas del ${desde} al ${hasta}` : `Al ${hoy}`}</p>
      </div>
      <div className="no-print flex flex-wrap items-end gap-3">
        <div className="flex rounded-lg border bg-white p-0.5">
          {tabs.map((t) => (
            <Link key={t.id} href={`/admin/reportes?tipo=${t.id}&desde=${desde}&hasta=${hasta}`}
              className={`rounded-md px-3 py-1.5 text-sm ${tipo === t.id ? "bg-marca text-white" : "text-gray-700"}`}>{t.t}</Link>
          ))}
        </div>
        {tipo === "ventas" && (
          <form className="flex flex-wrap items-end gap-2 text-sm">
            <input type="hidden" name="tipo" value="ventas" />
            <label>Desde<input type="date" name="desde" defaultValue={desde} className="input py-1.5" /></label>
            <label>Hasta<input type="date" name="hasta" defaultValue={hasta} className="input py-1.5" /></label>
            <button className="btn-secundario py-1.5">Ver</button>
          </form>
        )}
      </div>
      {contenido}
    </div>
  );
}

function Kpi({ t, v, n }: { t: string; v: string; n?: string }) {
  return <div className="tarjeta"><p className="text-xs text-gray-500">{t}</p><p className="text-xl font-bold">{v}</p>{n && <p className="text-xs text-gray-400">{n}</p>}</div>;
}

function Grupo({ titulo, filas }: { titulo: string; filas: [string, number][] }) {
  return (
    <div className="tarjeta text-sm">
      <p className="mb-1 font-semibold">{titulo}</p>
      {filas.length === 0 ? <p className="text-gray-500">Sin datos</p> : filas.map(([k, v]) => (
        <p key={k} className="flex justify-between capitalize"><span>{k}</span><span>{soles(v)}</span></p>
      ))}
    </div>
  );
}

function Tabla({ cabecera, filas }: { cabecera: string[]; filas: (string | number)[][] }) {
  return (
    <div className="tarjeta overflow-x-auto p-0">
      <table className="w-full text-left text-xs sm:text-sm">
        <thead className="bg-gray-50 text-gray-600"><tr>{cabecera.map((c) => <th key={c} className="whitespace-nowrap px-3 py-2 font-medium">{c}</th>)}</tr></thead>
        <tbody className="divide-y">
          {filas.length === 0 && <tr><td colSpan={cabecera.length} className="px-3 py-6 text-center text-gray-500">Sin datos en este periodo</td></tr>}
          {filas.map((f, i) => <tr key={i}>{f.map((c, j) => <td key={j} className="whitespace-nowrap px-3 py-1.5 capitalize-first">{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}
