import Link from "next/link";
import { notFound } from "next/navigation";
import { guardarProducto } from "../../../actions";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Categoria, Producto } from "@/lib/types";

export default async function EditarProducto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: cats } = await supabase.from("categorias").select("*").order("orden");
  const categorias = (cats ?? []) as Categoria[];

  let p: Partial<Producto> = { activo: true, stock: 0, stock_minimo: 2 };
  if (id !== "nuevo") {
    const { data } = await supabase.from("productos").select("*").eq("id", id).single();
    if (!data) notFound();
    p = data as Producto;
  }
  const nuevo = id === "nuevo";

  return (
    <div className="max-w-xl space-y-4">
      <Link href="/admin/productos" className="text-sm text-gray-500">← Productos</Link>
      <h1 className="text-2xl font-bold">{nuevo ? "Nuevo producto" : "Editar producto"}</h1>
      <form action={guardarProducto} className="tarjeta space-y-4">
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
        <Campo label="Descripción (se ve en la web)"><textarea name="descripcion" rows={2} className="input" defaultValue={p.descripcion ?? ""} /></Campo>

        <div className="grid grid-cols-3 gap-3">
          <Campo label="Costo (S/)"><input name="precio_costo" type="number" step="0.01" min="0" className="input" defaultValue={p.precio_costo ?? ""} /></Campo>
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
        <button className="btn-primario w-full">Guardar</button>
      </form>
    </div>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1"><span className="text-xs font-medium text-gray-600">{label}</span>{children}</label>;
}
