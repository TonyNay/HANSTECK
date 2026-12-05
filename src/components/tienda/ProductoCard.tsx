import Link from "next/link";
import { BotonAgregar } from "./Carrito";
import { soles } from "@/lib/config";
import { descuentoDe } from "./util";
import type { ProductoPublico } from "@/lib/types";

export function ImagenProducto({ p, className = "" }: { p: ProductoPublico; className?: string }) {
  if (p.imagen_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={p.imagen_url} alt={p.nombre} className={`h-full w-full object-contain ${className}`} loading="lazy" />;
  }
  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200">
      <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.2"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></svg>
    </div>
  );
}

export default function ProductoCard({ p, categoria }: { p: ProductoPublico; categoria?: string }) {
  const desc = descuentoDe(p);
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-300 hover:-translate-y-1 hover:border-sky-300 hover:shadow-[0_20px_40px_-20px_rgba(29,111,232,0.45)]">
      <Link href={`/producto/${p.slug}`} className="relative block aspect-square overflow-hidden bg-gradient-to-b from-slate-50 to-sky-50/60 p-4">
        <div className="h-full w-full transition duration-500 group-hover:scale-105"><ImagenProducto p={p} /></div>
        <div className="absolute left-3 top-3 flex flex-col gap-1">
          {desc > 0 && <span className="rounded-full bg-gradient-to-r from-red-600 to-rose-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">-{desc}%</span>}
          {p.destacado && <span className="rounded-full bg-gradient-to-r from-navy to-marca px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white shadow">Top</span>}
        </div>
        {p.stock <= 0 && <span className="absolute inset-x-0 bottom-0 bg-slate-900/80 py-1.5 text-center text-xs font-semibold uppercase tracking-widest text-white">Agotado</span>}
      </Link>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        {(categoria || p.marca) && <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">{p.marca ?? categoria}</p>}
        <Link href={`/producto/${p.slug}`} className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-slate-900 hover:text-marca">{p.nombre}</Link>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2">
          <span className="whitespace-nowrap text-lg font-extrabold text-navy sm:text-xl">{soles(p.precio_venta)}</span>
          {desc > 0 && <span className="whitespace-nowrap text-xs text-slate-400 line-through sm:text-sm">{soles(p.precio_antes!)}</span>}
        </div>
        <p className={`mt-1 text-xs ${p.stock <= 0 ? "text-red-600" : p.stock <= 3 ? "text-amber-600" : "text-emerald-600"}`}>
          {p.stock <= 0 ? "Sin stock por ahora" : p.stock <= 3 ? `¡Últimas ${p.stock} unidades!` : "Disponible · entrega en Huaraz"}
        </p>
        <div className="mt-auto pt-4">
          <BotonAgregar producto={{ id: p.id, nombre: p.nombre, slug: p.slug, precio: Number(p.precio_venta), imagen: p.imagen_url, stock: p.stock }} />
        </div>
      </div>
    </article>
  );
}
