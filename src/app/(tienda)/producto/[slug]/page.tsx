import Link from "next/link";
import { notFound } from "next/navigation";
import CompraProducto from "@/components/tienda/CompraProducto";
import ProductoCard, { ImagenProducto } from "@/components/tienda/ProductoCard";
import { descuentoDe, slugCategoria } from "@/components/tienda/util";
import { NEGOCIO, soles } from "@/lib/config";
import { cargarCatalogo } from "@/lib/tienda";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { productos } = await cargarCatalogo();
  const p = productos.find((x) => x.slug === slug);
  if (!p) return {};
  const titulo = `${p.nombre} · ${soles(p.precio_venta)}`;
  const descripcion = `${p.stock > 0 ? "Disponible" : "Agotado"} · Entrega en Huaraz · Paga con Yape, Plin o efectivo. ${p.descripcion ?? ""}`.trim();
  return {
    title: `${p.nombre} | HansTeck`,
    description: descripcion,
    openGraph: {
      type: "website", siteName: "HansTeck", locale: "es_PE", title: titulo, description: descripcion, url: `/producto/${p.slug}`,
      images: [{ url: `/og/producto/${p.slug}`, width: 1200, height: 630, alt: p.nombre }],
    },
    twitter: { card: "summary_large_image", title: titulo, description: descripcion },
  };
}

export default async function Producto({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { productos, categorias } = await cargarCatalogo();
  const p = productos.find((x) => x.slug === slug);
  if (!p) notFound();
  const cat = categorias.find((c) => c.id === p.categoria_id);
  const desc = descuentoDe(p);
  const caracteristicas = (p.caracteristicas ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  const relacionados = productos.filter((x) => x.id !== p.id && x.categoria_id === p.categoria_id).slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <nav className="mb-6 text-xs text-slate-500">
        <Link href="/" className="hover:text-marca">Inicio</Link> / <Link href="/tienda" className="hover:text-marca">Productos</Link>
        {cat && <> / <Link href={`/tienda?categoria=${slugCategoria(cat.nombre)}`} className="hover:text-marca">{cat.nombre}</Link></>}
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-8">
          <ImagenProducto p={p} />
          {desc > 0 && <span className="absolute left-4 top-4 rounded bg-red-600 px-2.5 py-1 text-sm font-bold text-white">-{desc}%</span>}
        </div>

        <div>
          {(p.marca || cat) && <p className="text-xs font-bold uppercase tracking-[0.25em] text-marca">{p.marca ?? cat?.nombre}</p>}
          <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl">{p.nombre}</h1>
          {p.descripcion && <p className="mt-4 text-base leading-relaxed text-slate-600">{p.descripcion}</p>}

          <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="whitespace-nowrap text-3xl font-black text-navy sm:text-4xl">{soles(p.precio_venta)}</span>
            {desc > 0 && <><span className="whitespace-nowrap text-lg text-slate-400 line-through sm:text-xl">{soles(p.precio_antes!)}</span><span className="whitespace-nowrap rounded bg-red-50 px-2 py-0.5 text-sm font-bold text-red-600">Ahorras {soles(p.precio_antes! - p.precio_venta)}</span></>}
          </div>
          <p className={`mt-2 text-sm font-medium ${p.stock <= 0 ? "text-red-600" : p.stock <= 3 ? "text-amber-600" : "text-emerald-600"}`}>
            {p.stock <= 0 ? "● Agotado por ahora" : p.stock <= 3 ? `● Últimas ${p.stock} unidades` : "● En stock"}
          </p>

          <div className="mt-6 max-w-md">
            <CompraProducto producto={{ id: p.id, nombre: p.nombre, slug: p.slug, precio: Number(p.precio_venta), imagen: p.imagen_url, stock: p.stock }} whatsapp={NEGOCIO.whatsapp} antes={p.precio_antes} />
          </div>

          <ul className="mt-8 grid gap-3 border-t border-slate-200 pt-6 text-sm sm:grid-cols-3">
            <li><b className="block text-slate-900">Entrega en Huaraz</b><span className="text-slate-500">En puntos de la ciudad</span></li>
            <li><b className="block text-slate-900">Paga al recibir</b><span className="text-slate-500">Yape, Plin o efectivo</span></li>
            <li><b className="block text-slate-900">Garantía</b><span className="text-slate-500">{p.garantia ?? "Por falla de fábrica"}</span></li>
          </ul>

          {caracteristicas.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-slate-900">Características</h2>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {caracteristicas.map((c, i) => <li key={i} className="flex gap-3 px-4 py-3 text-sm text-slate-700"><span className="text-marca">✓</span>{c}</li>)}
              </ul>
            </div>
          )}
        </div>
      </div>

      {relacionados.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-black tracking-tight text-slate-900">También te puede interesar</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">{relacionados.map((r) => <ProductoCard key={r.id} p={r} categoria={cat?.nombre} />)}</div>
        </section>
      )}
    </div>
  );
}
