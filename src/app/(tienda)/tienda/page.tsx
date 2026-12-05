import Link from "next/link";
import ProductoCard from "@/components/tienda/ProductoCard";
import { descuentoDe, slugCategoria } from "@/components/tienda/util";
import { cargarCatalogo } from "@/lib/tienda";

type SP = { categoria?: string; q?: string; orden?: string; ofertas?: string; disponibles?: string; min?: string; max?: string };

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  return { title: `${sp.q ? `"${sp.q}"` : "Productos"} | HansTeck` };
}

export default async function Catalogo({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { categorias, productos } = await cargarCatalogo();
  const cat = categorias.find((c) => slugCategoria(c.nombre) === sp.categoria);
  const q = (sp.q ?? "").trim().toLowerCase();
  const min = sp.min ? Number(sp.min) : null;
  const max = sp.max ? Number(sp.max) : null;

  let lista = productos.filter((p) =>
    (!cat || p.categoria_id === cat.id) &&
    (!q || `${p.nombre} ${p.marca ?? ""} ${p.descripcion ?? ""}`.toLowerCase().includes(q)) &&
    (!sp.ofertas || descuentoDe(p) > 0) &&
    (!sp.disponibles || p.stock > 0) &&
    (min === null || p.precio_venta >= min) && (max === null || p.precio_venta <= max));
  const orden = sp.orden ?? "relevancia";
  lista = [...lista].sort((a, b) =>
    orden === "menor" ? a.precio_venta - b.precio_venta :
    orden === "mayor" ? b.precio_venta - a.precio_venta :
    orden === "nuevo" ? (b.creado_en ?? "").localeCompare(a.creado_en ?? "") :
    Number(b.stock > 0) - Number(a.stock > 0) || Number(b.destacado) - Number(a.destacado));

  const url = (cambios: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...cambios }).filter(([, v]) => v) as [string, string][]);
    return `/tienda${p.size ? `?${p}` : ""}`;
  };
  const titulo = cat?.nombre ?? (sp.ofertas ? "Ofertas" : q ? `Resultados para “${sp.q}”` : "Todos los productos");
  const nombreCat = (id: number | null) => categorias.find((c) => c.id === id)?.nombre;

  const filtros = (
    <form className="space-y-3">
            {sp.categoria && <input type="hidden" name="categoria" value={sp.categoria} />}
            {sp.q && <input type="hidden" name="q" value={sp.q} />}
            {sp.orden && <input type="hidden" name="orden" value={sp.orden} />}
            <p className="text-xs font-bold uppercase tracking-widest text-slate-900">Precio (S/)</p>
            <div className="flex items-center gap-2">
              <input name="min" type="number" min={0} defaultValue={sp.min} placeholder="Mín." className="input" />
              <span className="text-slate-400">–</span>
              <input name="max" type="number" min={0} defaultValue={sp.max} placeholder="Máx." className="input" />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="disponibles" value="1" defaultChecked={Boolean(sp.disponibles)} /> Solo disponibles</label>
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="ofertas" value="1" defaultChecked={Boolean(sp.ofertas)} /> Solo ofertas</label>
            <button className="btn-degradado w-full">Aplicar filtros</button>
            <Link href="/tienda" className="block text-center text-xs text-slate-500 underline">Limpiar filtros</Link>
          </form>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <nav className="mb-2 text-xs text-slate-500"><Link href="/" className="hover:text-marca">Inicio</Link> / <span className="text-slate-800">{titulo}</span></nav>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-black tracking-tight text-navy sm:text-3xl">{titulo}</h1>
        <p className="text-sm text-slate-500">{lista.length} producto(s)</p>
      </div>

      {/* Celular: categorías deslizables y filtros plegables */}
      <div className="-mx-4 mb-5 space-y-3 lg:hidden">
        <div className="flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          <Link href={url({ categoria: undefined })} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${!cat ? "bg-gradient-to-r from-navy to-marca text-white shadow-md shadow-marca/25" : "border border-slate-200 bg-white text-slate-700"}`}>Todas</Link>
          {categorias.map((c) => (
            <Link key={c.id} href={url({ categoria: slugCategoria(c.nombre) })} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${cat?.id === c.id ? "bg-gradient-to-r from-navy to-marca text-white shadow-md shadow-marca/25" : "border border-slate-200 bg-white text-slate-700"}`}>{c.nombre}</Link>
          ))}
        </div>
        <details className="group mx-4 rounded-xl border border-slate-200 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-navy">
            Filtrar por precio y disponibilidad <span className="transition group-open:rotate-180">⌄</span>
          </summary>
          <div className="border-t border-slate-100 p-4">{filtros}</div>
        </details>
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="hidden space-y-6 lg:block">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-900">Categorías</p>
            <ul className="space-y-0.5 text-sm">
              <li><Link href={url({ categoria: undefined })} className={`block rounded px-2 py-1.5 ${!cat ? "bg-gradient-to-r from-navy to-marca font-semibold text-white" : "text-slate-700 hover:bg-slate-100"}`}>Todas</Link></li>
              {categorias.map((c) => (
                <li key={c.id}><Link href={url({ categoria: slugCategoria(c.nombre) })} className={`flex justify-between rounded px-2 py-1.5 ${cat?.id === c.id ? "bg-gradient-to-r from-navy to-marca font-semibold text-white" : "text-slate-700 hover:bg-slate-100"}`}>
                  {c.nombre}<span className="text-xs opacity-60">{productos.filter((p) => p.categoria_id === c.id).length}</span></Link></li>
              ))}
            </ul>
          </div>
          {filtros}
        </aside>

        <section>
          <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 text-sm">
            <span className="text-slate-500">Ordenar por:</span>
            {[["relevancia", "Relevancia"], ["menor", "Menor precio"], ["mayor", "Mayor precio"], ["nuevo", "Más nuevos"]].map(([v, t]) => (
              <Link key={v} href={url({ orden: v === "relevancia" ? undefined : v })} className={`rounded-full px-3 py-1 ${orden === v ? "bg-navy font-semibold text-white" : "text-slate-700 hover:bg-slate-100"}`}>{t}</Link>
            ))}
          </div>
          {lista.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-16 text-center">
              <p className="font-semibold text-slate-900">No encontramos productos con esos filtros.</p>
              <p className="mt-1 text-sm text-slate-500">Prueba con otra búsqueda o escríbenos por WhatsApp y te lo conseguimos.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
              {lista.map((p) => <ProductoCard key={p.id} p={p} categoria={nombreCat(p.categoria_id)} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
