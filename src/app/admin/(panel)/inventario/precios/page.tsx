import { guardarPrecios } from "../../../acciones-gestion";
import { Aviso, Campo, Encabezado, Filtros, FilaVacia, TablaContenedor } from "@/components/admin/ui";
import { soles } from "@/lib/config";
import { fechaCorta } from "@/lib/fechas";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

type Prod = { id: number; nombre: string; precio_costo: number; precio_venta: number; precio_antes: number | null; categoria_id: number | null; categorias: { nombre: string } | null };

export default async function Precios({ searchParams }: { searchParams: Promise<{ q?: string; categoria?: string }> }) {
  const f = await searchParams;
  const perfil = await obtenerPerfil();
  const editar = puede(perfil.rol, PUEDE.cambiarPrecios);
  const verCostos = puede(perfil.rol, PUEDE.verCostos);
  const supabase = await crearClienteServidor();
  const [{ data }, { data: cats }, { data: hist }] = await Promise.all([
    supabase.from("productos").select("id, nombre, precio_costo, precio_venta, precio_antes, categoria_id, categorias(nombre)").eq("activo", true).order("nombre"),
    supabase.from("categorias").select("id, nombre").order("orden"),
    supabase.from("historial_precios").select("id, fecha, precio_anterior, precio_nuevo, productos(nombre)").order("fecha", { ascending: false }).limit(15),
  ]);
  const t = (f.q ?? "").toLowerCase();
  const prods = ((data ?? []) as unknown as Prod[]).filter((p) => (!t || p.nombre.toLowerCase().includes(t)) && (!f.categoria || String(p.categoria_id) === f.categoria));
  const historial = (hist ?? []) as unknown as { id: number; fecha: string; precio_anterior: number; precio_nuevo: number; productos: { nombre: string } | null }[];

  return (
    <div>
      <Encabezado titulo="Lista de precios" descripcion={editar ? "Edita varios precios a la vez y guarda. Cada cambio queda en el historial." : "Precios vigentes de venta. Solo el administrador puede modificarlos."} />
      {!editar && <Aviso>Para cambiar un precio, pídeselo al administrador.</Aviso>}
      <Filtros limpiar="/admin/inventario/precios">
        <Campo label="Buscar"><input name="q" defaultValue={f.q} className="input" placeholder="Producto" /></Campo>
        <Campo label="Categoría"><select name="categoria" defaultValue={f.categoria ?? ""} className="input"><option value="">Todas</option>{(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Campo>
      </Filtros>
      <form action={guardarPrecios}>
        <TablaContenedor pie={editar ? <div className="flex items-center justify-between"><span>{prods.length} producto(s)</span><button className="btn-azul py-1.5">Guardar cambios de precios</button></div> : `${prods.length} producto(s)`}>
          <table className="tabla">
            <thead><tr><th>Producto</th><th>Categoría</th>{verCostos && <th className="text-right">Costo</th>}<th className="text-right">Precio de venta</th><th className="text-right">Precio antes (oferta)</th>{verCostos && <th className="text-right">Margen</th>}</tr></thead>
            <tbody>
              {prods.length === 0 && <FilaVacia columnas={6} />}
              {prods.map((p) => (
                <tr key={p.id}>
                  <td className="font-medium text-slate-900">{p.nombre}</td>
                  <td>{p.categorias?.nombre ?? "—"}</td>
                  {verCostos && <td className="text-right">{soles(p.precio_costo)}</td>}
                  <td className="text-right">
                    {editar ? (<>
                      <input type="hidden" name={`original_${p.id}`} value={p.precio_venta} />
                      <input name={`precio_${p.id}`} type="number" step="0.1" min="0" defaultValue={p.precio_venta} className="input ml-auto w-28 py-1 text-right font-semibold" />
                    </>) : <b>{soles(p.precio_venta)}</b>}
                  </td>
                  <td className="text-right">
                    {editar ? (<>
                      <input type="hidden" name={`antes_original_${p.id}`} value={p.precio_antes ?? ""} />
                      <input name={`antes_${p.id}`} type="number" step="0.1" min="0" defaultValue={p.precio_antes ?? ""} placeholder="—" className="input ml-auto w-28 py-1 text-right" />
                    </>) : (p.precio_antes ? soles(p.precio_antes) : "—")}
                  </td>
                  {verCostos && <td className="text-right">{p.precio_venta > 0 ? Math.round(((p.precio_venta - p.precio_costo) / p.precio_venta) * 100) : 0}%</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </TablaContenedor>
      </form>

      <h2 className="mb-2 mt-6 text-sm font-semibold text-slate-900">Últimos cambios de precio</h2>
      <TablaContenedor>
        <table className="tabla">
          <thead><tr><th>Fecha</th><th>Producto</th><th className="text-right">Antes</th><th className="text-right">Ahora</th></tr></thead>
          <tbody>
            {historial.length === 0 && <FilaVacia columnas={4} texto="Sin cambios registrados." />}
            {historial.map((h) => <tr key={h.id}><td>{fechaCorta(h.fecha)}</td><td>{h.productos?.nombre}</td><td className="text-right">{soles(h.precio_anterior)}</td><td className="text-right font-semibold">{soles(h.precio_nuevo)}</td></tr>)}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
