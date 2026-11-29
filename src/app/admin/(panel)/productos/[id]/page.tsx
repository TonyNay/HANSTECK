import Link from "next/link";
import { notFound } from "next/navigation";
import { guardarProducto } from "../../../actions";
import { Aviso, Campo, Encabezado, FilaVacia, TablaContenedor } from "@/components/admin/ui";
import { soles } from "@/lib/config";
import { fechaCorta } from "@/lib/fechas";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Categoria, Producto } from "@/lib/types";

type P = Producto & { codigo_barra: string | null; proveedor_id: number | null; caracteristicas: string | null; garantia: string | null };
type Movimiento = { id: number; fecha: string; tipo: string; cantidad: number; stock_anterior: number; stock_nuevo: number; referencia: string | null };

export default async function FichaProducto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const nuevo = id === "nuevo";
  const perfil = await obtenerPerfil();
  const editar = puede(perfil.rol, PUEDE.editarProductos);
  const cambiarPrecio = nuevo ? editar : puede(perfil.rol, PUEDE.cambiarPrecios);
  const verCostos = puede(perfil.rol, PUEDE.verCostos);
  const supabase = await crearClienteServidor();
  const [{ data: cats }, { data: provs }] = await Promise.all([
    supabase.from("categorias").select("*").order("orden"),
    supabase.from("proveedores").select("id, nombre").eq("activo", true).order("nombre"),
  ]);
  const categorias = (cats ?? []) as Categoria[];

  let p: Partial<P> = { activo: true, stock: 0, stock_minimo: 2 };
  let kardex: Movimiento[] = [];
  if (!nuevo) {
    const { data } = await supabase.from("productos").select("*").eq("id", id).single();
    if (!data) notFound();
    p = data as P;
    const { data: movs } = await supabase.from("movimientos_inventario").select("*").eq("producto_id", id).order("fecha", { ascending: false }).limit(100);
    kardex = (movs ?? []) as Movimiento[];
  }

  return (
    <div>
      <Link href="/admin/productos" className="text-sm text-slate-500 hover:text-marca">← Stock de productos</Link>
      <Encabezado titulo={nuevo ? "Nuevo producto" : p.nombre ?? "Producto"} descripcion={nuevo ? "Completa la ficha; lo que marques como visible aparecerá en la tienda." : `Stock actual: ${p.stock} und.`}>
        {!nuevo && p.activo && <Link href={`/producto/${p.slug}`} target="_blank" className="btn-secundario">Ver en tienda ↗</Link>}
      </Encabezado>
      {!editar && <Aviso>Estás viendo la ficha en modo lectura.</Aviso>}

      <form action={guardarProducto}>
        <fieldset disabled={!editar} className="grid gap-4 lg:grid-cols-3">
          {!nuevo && <input type="hidden" name="id" value={p.id} />}
          <input type="hidden" name="imagen_url_actual" value={p.imagen_url ?? ""} />

          <section className="tarjeta space-y-4 lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Información general</p>
            <Campo label="Nombre del producto *"><input name="nombre" className="input" defaultValue={p.nombre} required placeholder="Audífonos Bluetooth TWS con estuche de carga" /></Campo>
            <div className="grid gap-3 sm:grid-cols-3">
              <Campo label="Categoría">
                <select name="categoria_id" className="input" defaultValue={p.categoria_id ?? ""}><option value="">—</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
              </Campo>
              <Campo label="Marca"><input name="marca" className="input" defaultValue={p.marca ?? ""} /></Campo>
              <Campo label="Código de barras"><input name="codigo_barra" className="input font-mono" defaultValue={p.codigo_barra ?? ""} placeholder="Escanear" /></Campo>
            </div>
            <Campo label="Descripción corta (tienda)"><textarea name="descripcion" rows={2} className="input" defaultValue={p.descripcion ?? ""} /></Campo>
            <Campo label="Características (una por línea)"><textarea name="caracteristicas" rows={4} className="input" defaultValue={p.caracteristicas ?? ""} placeholder={"Bluetooth 5.3\nHasta 20 h de batería\nResistente a salpicaduras"} /></Campo>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo label="Garantía"><input name="garantia" className="input" defaultValue={p.garantia ?? ""} placeholder="7 días por defecto de fábrica" /></Campo>
              <Campo label="Proveedor habitual">
                <select name="proveedor_id" className="input" defaultValue={p.proveedor_id ?? ""}><option value="">—</option>{(provs ?? []).map((pr) => <option key={pr.id} value={pr.id}>{pr.nombre}</option>)}</select>
              </Campo>
            </div>
          </section>

          <section className="space-y-4">
            <div className="tarjeta space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Imagen</p>
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.imagen_url ? <img src={p.imagen_url} alt="" className="h-full w-full object-contain" /> : <span className="text-sm text-slate-400">Sin imagen</span>}
              </div>
              <input name="imagen" type="file" accept="image/*" className="text-sm" />
            </div>

            <div className="tarjeta space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Precios y stock</p>
              {verCostos && <Campo label="Costo unitario (S/)"><input name="precio_costo" type="number" step="0.01" min="0" className="input" defaultValue={p.precio_costo ?? ""} /></Campo>}
              {cambiarPrecio ? (
                <div className="grid grid-cols-2 gap-3">
                  <Campo label="Precio venta *"><input name="precio_venta" type="number" step="0.01" min="0" className="input font-semibold" defaultValue={p.precio_venta ?? ""} required /></Campo>
                  <Campo label="Precio antes"><input name="precio_antes" type="number" step="0.01" min="0" className="input" defaultValue={p.precio_antes ?? ""} placeholder="Oferta" /></Campo>
                </div>
              ) : (
                <div className="rounded-md bg-slate-50 p-3 text-sm"><span className="etiqueta">Precio de venta</span><b className="text-lg">{soles(p.precio_venta ?? 0)}</b><p className="text-xs text-slate-500">Solo el administrador cambia precios.</p></div>
              )}
              <div className="grid grid-cols-2 gap-3">
                {nuevo ? <Campo label="Stock inicial"><input name="stock" type="number" className="input" defaultValue={0} /></Campo>
                  : <Campo label="Stock actual"><input disabled className="input" value={p.stock} /></Campo>}
                <Campo label="Stock mínimo"><input name="stock_minimo" type="number" min="0" className="input" defaultValue={p.stock_minimo} /></Campo>
              </div>
              <div className="space-y-2 border-t border-slate-100 pt-3 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" name="activo" defaultChecked={p.activo} /> Visible en la tienda</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="destacado" defaultChecked={p.destacado} /> Destacado en la portada</label>
              </div>
            </div>
            {editar && <button className="btn-azul w-full py-3">Guardar producto</button>}
          </section>
        </fieldset>
      </form>

      {!nuevo && (
        <div className="mt-6">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">Kardex del producto</h2>
          <TablaContenedor>
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Tipo</th><th className="text-right">Entrada</th><th className="text-right">Salida</th><th className="text-right">Saldo</th><th>Referencia</th></tr></thead>
              <tbody>
                {kardex.length === 0 && <FilaVacia columnas={6} texto="Sin movimientos todavía." />}
                {kardex.map((m) => (
                  <tr key={m.id}>
                    <td>{fechaCorta(m.fecha)}</td><td className="capitalize">{m.tipo}</td>
                    <td className="text-right text-emerald-600">{m.cantidad > 0 ? `+${m.cantidad}` : ""}</td>
                    <td className="text-right text-red-600">{m.cantidad < 0 ? m.cantidad : ""}</td>
                    <td className="text-right font-semibold">{m.stock_nuevo}</td><td className="text-slate-500">{m.referencia ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TablaContenedor>
        </div>
      )}
    </div>
  );
}
