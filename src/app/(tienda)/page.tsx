import Link from "next/link";
import Hero from "@/components/tienda/Hero";
import ProductoCard, { ImagenProducto } from "@/components/tienda/ProductoCard";
import { descuentoDe, slugCategoria } from "@/components/tienda/util";
import { NEGOCIO } from "@/lib/config";
import { cargarCatalogo } from "@/lib/tienda";

export const revalidate = 60;

export default async function Portada() {
  const { categorias, productos } = await cargarCatalogo();
  const nombreCat = (id: number | null) => categorias.find((c) => c.id === id)?.nombre;
  const conStock = productos.filter((p) => p.stock > 0);
  const destacados = (conStock.filter((p) => p.destacado).length ? conStock.filter((p) => p.destacado) : conStock).slice(0, 5);
  const ofertas = conStock.filter((p) => descuentoDe(p) > 0).sort((a, b) => descuentoDe(b) - descuentoDe(a)).slice(0, 8);
  const nuevos = [...productos].sort((a, b) => (b.creado_en ?? "").localeCompare(a.creado_en ?? "")).slice(0, 8);
  const cats = categorias.map((c) => ({ ...c, items: productos.filter((p) => p.categoria_id === c.id) })).filter((c) => c.items.length > 0);

  return (
    <>
      <Hero slides={destacados.map((p) => ({ id: p.id, nombre: p.nombre, slug: p.slug, descripcion: p.descripcion, precio: Number(p.precio_venta), antes: p.precio_antes, imagen: p.imagen_url, categoria: nombreCat(p.categoria_id) ?? null }))} />

      {cats.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12">
          <Titulo titulo="Compra por categoría" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {cats.map((c) => (
              <Link key={c.id} href={`/tienda?categoria=${slugCategoria(c.nombre)}`} className="group overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-sky-50 transition duration-300 hover:-translate-y-1 hover:border-sky-300 hover:shadow-[0_20px_40px_-20px_rgba(29,111,232,0.45)]">
                <div className="aspect-square p-5 transition duration-500 group-hover:scale-105"><ImagenProducto p={c.items.find((p) => p.imagen_url) ?? c.items[0]} /></div>
                <div className="fondo-marca px-3 py-3 text-center">
                  <p className="text-sm font-semibold text-white">{c.nombre}</p>
                  <p className="text-xs text-sky-200/80">{c.items.length} producto(s)</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {ofertas.length > 0 && (
        <section className="bg-gradient-to-b from-sky-50/70 to-white py-12">
          <div className="mx-auto max-w-7xl px-4">
            <Titulo titulo="Ofertas de la semana" enlace="/tienda?ofertas=1" />
            <Rejilla>{ofertas.map((p) => <ProductoCard key={p.id} p={p} categoria={nombreCat(p.categoria_id)} />)}</Rejilla>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 py-12">
        <Titulo titulo="Lo más nuevo" enlace="/tienda" />
        {nuevos.length === 0 ? <p className="py-10 text-center text-slate-500">Pronto tendremos productos disponibles.</p>
          : <Rejilla>{nuevos.map((p) => <ProductoCard key={p.id} p={p} categoria={nombreCat(p.categoria_id)} />)}</Rejilla>}
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-14">
        <div className="fondo-marca relative overflow-hidden rounded-3xl px-6 py-10 text-white shadow-2xl shadow-navy/30 sm:px-12">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-sky-400/30 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-black sm:text-3xl">¿No encuentras lo que buscas?</h2>
              <p className="mt-2 max-w-xl text-white/75">Escríbenos por WhatsApp y te lo conseguimos. Atendemos pedidos especiales para Huaraz y alrededores.</p>
            </div>
            <a href={`https://wa.me/${NEGOCIO.whatsapp}`} target="_blank" rel="noopener" className="rounded-full bg-[#25D366] px-7 py-3 font-bold text-white hover:bg-[#1da851]">Escribir por WhatsApp</a>
          </div>
        </div>
      </section>
    </>
  );
}

function Titulo({ titulo, enlace }: { titulo: string; enlace?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <span className="mb-2 block h-1 w-12 rounded-full bg-gradient-to-r from-marca to-sky-400" />
        <h2 className="text-2xl font-black tracking-tight text-navy sm:text-3xl">{titulo}</h2>
      </div>
      {enlace && <Link href={enlace} className="shrink-0 text-sm font-semibold text-marca hover:underline">Ver todo →</Link>}
    </div>
  );
}

function Rejilla({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">{children}</div>;
}
