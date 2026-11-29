import { guardarSede } from "../../acciones-gestion";
import { Encabezado, Estado, FilaVacia, TablaContenedor } from "@/components/admin/ui";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function Sedes() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("puntos_entrega").select("*").order("nombre");
  const sedes = (data ?? []) as { id: number; nombre: string; referencia: string | null; activo: boolean }[];
  return (
    <div className="max-w-4xl">
      <Encabezado titulo="Sedes y puntos de entrega" descripcion="Lugares donde entregan o venden. Aparecen en la venta, en los filtros del listado y en la tienda." />
      <form action={guardarSede} className="tarjeta mb-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label><span className="etiqueta">Nombre</span><input name="nombre" required className="input" placeholder="Ej. Plaza de Armas" /></label>
        <label><span className="etiqueta">Referencia</span><input name="referencia" className="input" placeholder="Ej. Frente a la Catedral" /></label>
        <button className="btn-azul">Agregar</button>
      </form>
      <TablaContenedor>
        <table className="tabla">
          <thead><tr><th>Nombre</th><th>Referencia</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {sedes.length === 0 && <FilaVacia columnas={4} />}
            {sedes.map((s) => (
              <tr key={s.id}>
                <td colSpan={2}>
                  <form action={guardarSede} id={`sede-${s.id}`} className="grid grid-cols-2 gap-2">
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="activo" value={String(s.activo)} />
                    <input name="nombre" defaultValue={s.nombre} className="input py-1" />
                    <input name="referencia" defaultValue={s.referencia ?? ""} className="input py-1" />
                  </form>
                </td>
                <td><Estado valor={s.activo ? "activo" : "inactivo"} /></td>
                <td>
                  <div className="flex justify-end gap-2">
                    <button form={`sede-${s.id}`} className="btn-secundario px-2 py-1 text-xs">Guardar</button>
                    <form action={guardarSede}>
                      <input type="hidden" name="id" value={s.id} /><input type="hidden" name="nombre" value={s.nombre} /><input type="hidden" name="referencia" value={s.referencia ?? ""} />
                      <input type="hidden" name="activo" value={String(!s.activo)} />
                      <button className="text-xs font-semibold text-slate-500 hover:underline">{s.activo ? "Desactivar" : "Activar"}</button>
                    </form>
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
