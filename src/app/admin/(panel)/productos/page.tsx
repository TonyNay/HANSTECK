import Link from "next/link";
import { ajustarStock } from "../../actions";
import { soles } from "@/lib/config";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Producto } from "@/lib/types";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";

export default async function Productos({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const perfil = await obtenerPerfil();
  const editar = puede(perfil.rol, PUEDE.editarProductos);
  const verCostos = puede(perfil.rol, PUEDE.verCostos);
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("productos").select("*, categorias(nombre)").order("nombre");
  const termino = (q ?? "").trim().toLowerCase();
  const productos = ((data ?? []) as (Producto & { codigo_barra?: string | null; categorias: { nombre: string } | null })[])
    .filter((p) => !termino || p.nombre.toLowerCase().includes(termino) || p.codigo_barra === q?.trim());

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Productos</h1>
        {editar && <Link href="/admin/productos/nuevo" className="btn-primario">+ Nuevo</Link>}
      </div>
      <form className="flex gap-2">
        <input name="q" className="input" placeholder="Buscar por nombre o código de barras…" defaultValue={q} />
        <button className="btn-secundario">Buscar</button>
      </form>
      {productos.length === 0 && <p className="tarjeta text-sm text-gray-500">Aún no tienes productos. Crea el primero.</p>}
      <div className="space-y-2">
        {productos.map((p) => {
          const margen = p.precio_venta > 0 ? Math.round(((p.precio_venta - p.precio_costo) / p.precio_venta) * 100) : 0;
          return (
            <div key={p.id} className={`tarjeta flex items-center gap-3 p-3 ${p.activo ? "" : "opacity-60"}`}>
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.imagen_url ? <img src={p.imagen_url} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-2xl text-gray-300">📦</div>}
              </div>
              <Link href={`/admin/productos/${p.id}`} className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.nombre} {!p.activo && <span className="text-xs font-normal text-gray-500">(oculto)</span>}</p>
                <p className="text-xs text-gray-500">
                  {p.categorias?.nombre ?? "Sin categoría"}
                  {verCostos ? ` · Costo ${soles(p.precio_costo)} · Venta ${soles(p.precio_venta)} · Margen ${margen}%` : ` · ${soles(p.precio_venta)} · Stock ${p.stock}`}
                </p>
              </Link>
              {editar && <form action={ajustarStock} className="flex items-center gap-1">
                <input type="hidden" name="id" value={p.id} />
                <input name="stock" type="number" defaultValue={p.stock} className={`input w-16 px-2 text-center ${p.stock <= p.stock_minimo ? "border-orange-400 text-orange-700" : ""}`} aria-label="Stock" />
                <button className="btn-secundario px-2" title="Guardar stock">✓</button>
              </form>}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-gray-500">Consejo: para sumar mercadería usa <Link className="underline" href="/admin/compras">Compras</Link>, así el costo promedio se calcula solo. Corrige el stock aquí solo para ajustes (queda registrado en el kardex).</p>
    </div>
  );
}
