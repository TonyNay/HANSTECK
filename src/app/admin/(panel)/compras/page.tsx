import { registrarCompra } from "../../actions";
import { soles } from "@/lib/config";
import { fechaCorta } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function Compras() {
  const supabase = await crearClienteServidor();
  const [prods, compras] = await Promise.all([
    supabase.from("productos").select("id, nombre, precio_costo").order("nombre"),
    supabase.from("compras").select("id, fecha, proveedor, cantidad, costo_unitario, productos(nombre)").order("fecha", { ascending: false }).limit(50),
  ]);
  const lista = (compras.data ?? []) as unknown as { id: number; fecha: string; proveedor: string | null; cantidad: number; costo_unitario: number; productos: { nombre: string } | null }[];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Compras a proveedores</h1>
      <form action={registrarCompra} className="tarjeta grid grid-cols-2 gap-3">
        <select name="producto_id" className="input col-span-2" required defaultValue="">
          <option value="" disabled>Producto…</option>
          {(prods.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
        <input name="cantidad" type="number" min={1} className="input" placeholder="Cantidad" required />
        <input name="costo_unitario" type="number" step="0.01" min={0} className="input" placeholder="Costo c/u (S/)" required />
        <input name="proveedor" className="input" placeholder="Proveedor" />
        <input name="notas" className="input" placeholder="Notas" />
        <button className="btn-primario col-span-2">Registrar compra (suma stock)</button>
      </form>
      <div className="space-y-2">
        {lista.map((c) => (
          <div key={c.id} className="tarjeta flex justify-between p-3 text-sm">
            <div>
              <p className="font-semibold">{c.cantidad} × {c.productos?.nombre}</p>
              <p className="text-xs text-gray-500">{fechaCorta(c.fecha)}{c.proveedor && ` · ${c.proveedor}`} · {soles(c.costo_unitario)} c/u</p>
            </div>
            <p className="font-semibold">{soles(c.cantidad * c.costo_unitario)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
