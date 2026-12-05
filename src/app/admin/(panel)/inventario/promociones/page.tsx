import { cambiarDestacado, ponerOferta, quitarOferta } from "../../../acciones-gestion";
import { Aviso, Encabezado, Estado, FilaVacia, Kpi, TablaContenedor } from "@/components/admin/ui";
import { soles } from "@/lib/config";
import { crearClienteServidor } from "@/lib/supabase/server";

type Prod = { id: number; nombre: string; precio_venta: number; precio_antes: number | null; destacado: boolean; stock: number; categorias: { nombre: string } | null };

export default async function Promociones({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const supabase = await crearClienteServidor();
  let consulta = supabase.from("productos").select("id, nombre, precio_venta, precio_antes, destacado, stock, categorias(nombre)").eq("activo", true).order("nombre");
  if (q.trim()) consulta = consulta.ilike("nombre", `%${q.trim()}%`);
  const { data } = await consulta;
  const productos = (data ?? []) as unknown as Prod[];
  const enOferta = productos.filter((p) => p.precio_antes && p.precio_antes > p.precio_venta);
  const destacados = productos.filter((p) => p.destacado);

  return (
    <div>
      <Encabezado titulo="Promociones y destacados" descripcion="Pon productos en oferta y elige cuáles salen en el carrusel de la portada de la tienda." />
      <Aviso>
        <b>Oferta:</b> escribe el precio de oferta y toca <i>Poner oferta</i>. En la tienda se verá el precio anterior tachado y el % de descuento.
        <i> Quitar oferta</i> devuelve el precio normal. <b>Destacado:</b> el producto aparece en el carrusel grande de la portada.
      </Aviso>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="En oferta" valor={String(enOferta.length)} tono={enOferta.length ? "navy" : "normal"} />
        <Kpi titulo="Destacados en portada" valor={String(destacados.length)} nota={destacados.length ? undefined : "Sin destacados, la portada usa los más nuevos"} />
      </div>
      <form className="no-print mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar producto…" className="input max-w-sm" />
        <button className="btn-primario">Buscar</button>
      </form>
      <TablaContenedor pie={`${productos.length} producto(s) activos`}>
        <table className="tabla">
          <thead><tr><th>Producto</th><th className="text-right">Precio normal</th><th className="text-right">Precio actual</th><th>Oferta</th><th>Portada</th></tr></thead>
          <tbody>
            {productos.length === 0 && <FilaVacia columnas={5} />}
            {productos.map((p) => {
              const oferta = p.precio_antes && p.precio_antes > p.precio_venta;
              const normal = Number(p.precio_antes ?? p.precio_venta);
              return (
                <tr key={p.id}>
                  <td><p className="font-medium text-slate-900">{p.nombre}</p><p className="text-xs text-slate-500">{p.categorias?.nombre ?? "Sin categoría"} · stock {p.stock}</p></td>
                  <td className="text-right">{soles(normal)}</td>
                  <td className="text-right font-semibold">
                    {soles(p.precio_venta)}
                    {oferta && <span className="ml-2"><Estado valor="nuevo" texto={`-${Math.round((1 - p.precio_venta / normal) * 100)}%`} /></span>}
                  </td>
                  <td>
                    {oferta ? (
                      <form action={quitarOferta}><input type="hidden" name="id" value={p.id} /><button className="btn-peligro">Quitar oferta</button></form>
                    ) : (
                      <form action={ponerOferta} className="flex items-center gap-1.5">
                        <input type="hidden" name="id" value={p.id} />
                        <input name="precio_oferta" type="number" step="0.01" min="0.1" max={normal - 0.01} required placeholder="S/ oferta" className="input w-28 py-1.5 text-sm" />
                        <button className="btn-azul px-3 py-1.5 text-xs">Poner oferta</button>
                      </form>
                    )}
                  </td>
                  <td>
                    <form action={cambiarDestacado}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="destacado" value={p.destacado ? "0" : "1"} />
                      <button className={p.destacado ? "btn-primario px-3 py-1.5 text-xs" : "btn-secundario px-3 py-1.5 text-xs"}>{p.destacado ? "★ Destacado" : "☆ Destacar"}</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
