import Link from "next/link";
import { notFound } from "next/navigation";
import { guardarProducto } from "../../../actions";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Categoria, Producto } from "@/lib/types";
import { fechaCorta } from "@/lib/fechas";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";

type Movimiento = { id: number; fecha: string; tipo: string; cantidad: number; stock_anterior: number; stock_nuevo: number; referencia: string | null };

export default async function EditarProducto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const perfil = await obtenerPerfil();
  const soloLectura = !puede(perfil.rol, PUEDE.editarProductos);
  const supabase = await crearClienteServidor();
  const { data: provs } = await supabase.from("proveedores").select("id, nombre").eq("activo", true).order("nombre");
  const { data: cats } = await supabase.from("categorias").select("*").order("orden");
  const categorias = (cats ?? []) as Categoria[];

  let p: Partial<Producto & { codigo_barra: string | null; proveedor_id: number | null }> = { activo: true, stock: 0, stock_minimo: 2 };
  let kardex: Movimiento[] = [];
  if (id !== "nuevo") {
    const { data } = await supabase.from("productos").select("*").eq("id", id).single();
    if (!data) notFound();
    p = data as Producto;
    const { data: movs } = await supabase.from("movimientos_inventario").select("*").eq("producto_id", id).order("fecha", { ascending: false }).limit(100);
    kardex = (movs ?? []) as Movimiento[];
  }
  const nuevo = id === "nuevo";

  return (
    <div className="max-w-xl space-y-4">
      <Link href="/admin/productos" className="text-sm text-gray-500">← Productos</Link>
      <h1 className="text-2xl font-bold">{nuevo ? "Nuevo producto" : "Editar producto"}</h1>
      <form action={guardarProducto} className="tarjeta space-y-4">
        <fieldset disabled={soloLectura} className="space-y-4">
        {!nuevo && <input type="hidden" name="id" value={p.id} />}
        <input type="hidden" name="imagen_url_actual" value={p.imagen_url ?? ""} />

        <Campo label="Nombre *"><input name="nombre" className="input" defaultValue={p.nombre} required placeholder="Audífonos Bluetooth TWS" /></Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Categoría">
            <select name="categoria_id" className="input" defaultValue={p.categoria_id ?? ""}>
              <option value="">—</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </Campo>
          <Campo label="Marca"><input name="marca" className="input" defaultValue={p.marca ?? ""} /></Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Código de barras"><input name="codigo_barra" className="input" defaultValue={p.codigo_barra ?? ""} placeholder="Escanéalo o escríbelo" /></Campo>
          <Campo label="Proveedor habitual">
            <select name="proveedor_id" className="input" defaultValue={p.proveedor_id ?? ""}>
              <option value="">—</option>
              {(provs ?? []).map((pr) => <option key={pr.id} value={pr.id}>{pr.nombre}</option>)}
            </select>
          </Campo>
        </div>
        <Campo label="Descripción (se ve en la web)"><textarea name="descripcion" rows={2} className="input" defaultValue={p.descripcion ?? ""} /></Campo>

        <div className="grid grid-cols-3 gap-3">
          {soloLectura ? <div /> : <Campo label="Costo (S/)"><input name="precio_costo" type="number" step="0.01" min="0" className="input" defaultValue={p.precio_costo ?? ""} /></Campo>}
          <Campo label="Precio venta *"><input name="precio_venta" type="number" step="0.01" min="0" className="input" defaultValue={p.precio_venta ?? ""} required /></Campo>
          <Campo label="Precio antes"><input name="precio_antes" type="number" step="0.01" min="0" className="input" defaultValue={p.precio_antes ?? ""} placeholder="oferta" /></Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {nuevo
            ? <Campo label="Stock inicial"><input name="stock" type="number" className="input" defaultValue={0} /></Campo>
            : <Campo label="Stock actual"><input disabled className="input bg-gray-50" value={p.stock} /></Campo>}
          <Campo label="Avisar si baja de"><input name="stock_minimo" type="number" min="0" className="input" defaultValue={p.stock_minimo} /></Campo>
        </div>

        <Campo label="Foto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.imagen_url && <img src={p.imagen_url} alt="" className="mb-2 h-24 w-24 rounded-lg object-cover" />}
          <input name="imagen" type="file" accept="image/*" className="text-sm" />
        </Campo>

        <div className="flex gap-6 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="activo" defaultChecked={p.activo} /> Visible en la web</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="destacado" defaultChecked={p.destacado} /> Destacado</label>
        </div>
        {!soloLectura && <button className="btn-primario w-full">Guardar</button>}
        </fieldset>
      </form>

      {!nuevo && (
        <section className="tarjeta">
          <h2 className="mb-2 font-semibold">Kardex (movimientos de stock)</h2>
          {kardex.length === 0 ? <p className="text-sm text-gray-500">Sin movimientos registrados todavía.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-gray-500"><tr><th className="py-1">Fecha</th><th>Tipo</th><th className="text-right">Cant.</th><th className="text-right">Antes</th><th className="text-right">Después</th><th className="pl-3">Ref.</th></tr></thead>
                <tbody className="divide-y">
                  {kardex.map((m) => (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap py-1">{fechaCorta(m.fecha)}</td>
                      <td className="capitalize">{m.tipo}</td>
                      <td className={`text-right font-semibold ${m.cantidad < 0 ? "text-red-600" : "text-green-700"}`}>{m.cantidad > 0 ? "+" : ""}{m.cantidad}</td>
                      <td className="text-right">{m.stock_anterior}</td>
                      <td className="text-right">{m.stock_nuevo}</td>
                      <td className="pl-3 text-gray-500">{m.referencia ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1"><span className="text-xs font-medium text-gray-600">{label}</span>{children}</label>;
}
