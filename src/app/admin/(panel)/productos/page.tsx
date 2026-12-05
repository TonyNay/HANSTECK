import Link from "next/link";
import { ajustarStock } from "../../actions";
import BotonesExportar from "@/components/BotonesExportar";
import { Campo, Encabezado, Estado, Filtros, FilaVacia, Kpi, TablaContenedor } from "@/components/admin/ui";
import { soles } from "@/lib/config";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

type Prod = { id: number; nombre: string; codigo_barra: string | null; marca: string | null; imagen_url: string | null; stock: number; stock_minimo: number; precio_costo: number; precio_venta: number; activo: boolean; categoria_id: number | null; categorias: { nombre: string } | null };

export default async function StockProductos({ searchParams }: { searchParams: Promise<{ q?: string; categoria?: string; stock?: string; estado?: string }> }) {
  const f = await searchParams;
  const perfil = await obtenerPerfil();
  const editar = puede(perfil.rol, PUEDE.editarProductos);
  const verCostos = puede(perfil.rol, PUEDE.verCostos);
  const supabase = await crearClienteServidor();
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.from("productos").select("id, nombre, codigo_barra, marca, imagen_url, stock, stock_minimo, precio_costo, precio_venta, activo, categoria_id, categorias(nombre)").order("nombre"),
    supabase.from("categorias").select("id, nombre").order("orden"),
  ]);
  const t = (f.q ?? "").trim().toLowerCase();
  const todos = (data ?? []) as unknown as Prod[];
  const productos = todos.filter((p) =>
    (!t || `${p.nombre} ${p.marca ?? ""} ${p.codigo_barra ?? ""}`.toLowerCase().includes(t)) &&
    (!f.categoria || String(p.categoria_id) === f.categoria) &&
    (!f.estado || (f.estado === "activo" ? p.activo : !p.activo)) &&
    (!f.stock || (f.stock === "agotado" ? p.stock <= 0 : f.stock === "bajo" ? p.stock > 0 && p.stock <= p.stock_minimo : p.stock > p.stock_minimo)));
  const unidades = productos.reduce((s, p) => s + Math.max(0, p.stock), 0);

  return (
    <div>
      <Encabezado titulo="Stock de productos" descripcion="Inventario actual. Para sumar mercadería usa Compras; los ajustes manuales quedan en el kardex.">
        {editar && <Link href="/admin/productos/nuevo" className="btn-azul">+ Nuevo producto</Link>}
      </Encabezado>
      <Filtros limpiar="/admin/productos">
        <Campo label="Buscar"><input name="q" defaultValue={f.q} className="input" placeholder="Nombre, marca o código" /></Campo>
        <Campo label="Categoría"><select name="categoria" defaultValue={f.categoria ?? ""} className="input"><option value="">Todas</option>{(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Campo>
        <Campo label="Stock"><select name="stock" defaultValue={f.stock ?? ""} className="input"><option value="">Todos</option><option value="ok">Suficiente</option><option value="bajo">Bajo</option><option value="agotado">Agotado</option></select></Campo>
        <Campo label="Estado"><select name="estado" defaultValue={f.estado ?? ""} className="input"><option value="">Todos</option><option value="activo">Visible en tienda</option><option value="inactivo">Oculto</option></select></Campo>
      </Filtros>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Productos" valor={String(productos.length)} />
        <Kpi titulo="Unidades en stock" valor={String(unidades)} />
        <Kpi titulo="Stock bajo / agotado" valor={`${productos.filter((p) => p.stock > 0 && p.stock <= p.stock_minimo).length} / ${productos.filter((p) => p.stock <= 0).length}`} tono="ambar" />
        {verCostos ? <Kpi titulo="Valor a costo" valor={soles(productos.reduce((s, p) => s + Math.max(0, p.stock) * Number(p.precio_costo), 0))} tono="navy" />
          : <Kpi titulo="Valor a precio de venta" valor={soles(productos.reduce((s, p) => s + Math.max(0, p.stock) * Number(p.precio_venta), 0))} tono="navy" />}
      </div>
      <TablaContenedor pie={<div className="flex items-center justify-between"><span>{productos.length} producto(s)</span>
        <BotonesExportar nombre="stock_productos" hoja="Stock" columnas={[{ titulo: "Código", clave: "codigo" }, { titulo: "Producto", clave: "nombre", ancho: 34 }, { titulo: "Categoría", clave: "cat" }, { titulo: "Stock", clave: "stock", ancho: 9 }, { titulo: "Mínimo", clave: "min", ancho: 9 }, { titulo: "Precio", clave: "precio", formato: "soles" }]}
          filas={productos.map((p) => ({ codigo: p.codigo_barra, nombre: p.nombre, cat: p.categorias?.nombre ?? "", stock: p.stock, min: p.stock_minimo, precio: Number(p.precio_venta) }))} /></div>}>
        <table className="tabla">
          <thead><tr><th>Producto</th><th>Código</th><th>Categoría</th>{verCostos && <th className="text-right">Costo</th>}<th className="text-right">Precio</th>{verCostos && <th className="text-right">Margen</th>}<th className="text-center">Stock</th><th>Estado</th>{editar && <th className="no-print">Ajuste rápido</th>}</tr></thead>
          <tbody>
            {productos.length === 0 && <FilaVacia columnas={9} />}
            {productos.map((p) => {
              const margen = p.precio_venta > 0 ? Math.round(((p.precio_venta - p.precio_costo) / p.precio_venta) * 100) : 0;
              return (
                <tr key={p.id} className={p.activo ? "" : "opacity-60"}>
                  <td>
                    <Link href={`/admin/productos/${p.id}`} className="flex items-center gap-3 hover:text-marca">
                      <span className="h-10 w-10 shrink-0 overflow-hidden rounded border border-slate-200 bg-slate-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {p.imagen_url && <img src={p.imagen_url} alt="" className="h-full w-full object-cover" />}
                      </span>
                      <span><span className="block font-medium text-slate-900">{p.nombre}</span>{p.marca && <span className="text-xs text-slate-400">{p.marca}</span>}</span>
                    </Link>
                  </td>
                  <td className="font-mono text-xs">{p.codigo_barra ?? "—"}</td>
                  <td>{p.categorias?.nombre ?? "—"}</td>
                  {verCostos && <td className="text-right">{soles(p.precio_costo)}</td>}
                  <td className="text-right font-semibold text-slate-900">{soles(p.precio_venta)}</td>
                  {verCostos && <td className={`text-right ${margen < 15 ? "text-red-600" : "text-emerald-600"}`}>{margen}%</td>}
                  <td className="text-center font-bold">{p.stock}</td>
                  <td><Estado valor={p.stock <= 0 ? "agotado" : p.stock <= p.stock_minimo ? "bajo" : "ok"} texto={p.stock <= 0 ? "Agotado" : p.stock <= p.stock_minimo ? "Bajo" : "Normal"} />{!p.activo && <span className="ml-1"><Estado valor="inactivo" texto="Oculto" /></span>}</td>
                  {editar && (
                    <td className="no-print">
                      <form action={ajustarStock} className="flex items-center gap-1">
                        <input type="hidden" name="id" value={p.id} />
                        <input name="stock" type="number" defaultValue={p.stock} className="input w-16 px-2 py-1 text-center" aria-label="Stock" />
                        <button className="btn-secundario px-2 py-1 text-xs" title="Guardar">✓</button>
                      </form>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
