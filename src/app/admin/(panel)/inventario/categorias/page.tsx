import { eliminarCategoria, guardarCategoria } from "../../../acciones-gestion";
import { Encabezado, FilaVacia, TablaContenedor } from "@/components/admin/ui";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function Categorias() {
  const supabase = await crearClienteServidor();
  const [{ data: cats }, { data: prods }] = await Promise.all([
    supabase.from("categorias").select("id, nombre, orden").order("orden"),
    supabase.from("productos").select("categoria_id"),
  ]);
  const cuenta = (id: number) => (prods ?? []).filter((p) => p.categoria_id === id).length;
  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Categorías" descripcion="Se muestran en el menú de la tienda en el orden indicado." />
      <form action={guardarCategoria} className="tarjeta mb-4 flex flex-wrap items-end gap-3">
        <label className="flex-1"><span className="etiqueta">Nueva categoría</span><input name="nombre" required className="input" placeholder="Ej. Smartwatch" /></label>
        <label className="w-24"><span className="etiqueta">Orden</span><input name="orden" type="number" defaultValue={(cats?.length ?? 0) + 1} className="input" /></label>
        <button className="btn-azul">Agregar</button>
      </form>
      <TablaContenedor>
        <table className="tabla">
          <thead><tr><th>Nombre</th><th className="w-24">Orden</th><th className="text-right">Productos</th><th /></tr></thead>
          <tbody>
            {(cats ?? []).length === 0 && <FilaVacia columnas={4} />}
            {(cats ?? []).map((c) => (
              <tr key={c.id}>
                <td colSpan={2}>
                  <form action={guardarCategoria} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input name="nombre" defaultValue={c.nombre} className="input py-1" />
                    <input name="orden" type="number" defaultValue={c.orden} className="input w-20 py-1" />
                    <button className="btn-secundario px-2 py-1 text-xs">Guardar</button>
                  </form>
                </td>
                <td className="text-right">{cuenta(c.id)}</td>
                <td className="text-right">
                  {cuenta(c.id) === 0 && <form action={eliminarCategoria}><input type="hidden" name="id" value={c.id} /><button className="btn-peligro">Eliminar</button></form>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
