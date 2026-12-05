"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { soles } from "@/lib/config";

type Slide = { id: number; nombre: string; slug: string; descripcion: string | null; precio: number; antes: number | null; imagen: string | null; categoria: string | null };

export default function Hero({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  const n = slides.length;
  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 6000);
    return () => clearInterval(t);
  }, [n]);

  if (n === 0) {
    return (
      <section className="fondo-marca relative overflow-hidden text-white">
        <div className="mx-auto max-w-7xl px-4 py-20">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-sky-300">Huaraz · Áncash</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-black leading-tight sm:text-6xl">Tecnología que te acompaña.</h1>
          <p className="mt-4 max-w-xl text-lg text-white/75">Audífonos, cargadores, parlantes y accesorios con entrega en tu punto favorito de Huaraz.</p>
          <Link href="/tienda" className="mt-8 inline-flex rounded-full bg-white px-7 py-3 text-sm font-bold text-navy hover:bg-sky-100">Ver productos</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="fondo-marca relative overflow-hidden text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_45%,rgba(56,189,248,0.35),transparent_50%)]" />
      <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,#000,transparent_75%)]" />
      {slides.map((s, k) => (
        <div key={s.id} className={`transition-opacity duration-700 ${k === i ? "relative opacity-100" : "pointer-events-none absolute inset-0 opacity-0"}`}>
          <div className="relative mx-auto grid min-h-[420px] max-w-7xl items-center gap-6 px-4 py-8 md:grid-cols-2 md:gap-8 md:py-16">
            <div className="order-2 md:order-1">
              {s.categoria && <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-300">{s.categoria}</p>}
              <h2 className="mt-3 text-3xl font-black leading-tight sm:text-5xl">{s.nombre}</h2>
              {s.descripcion && <p className="mt-4 max-w-lg text-base text-white/75 sm:text-lg">{s.descripcion}</p>}
              <div className="mt-6 flex items-baseline gap-3">
                <span className="texto-degradado text-4xl font-black">{soles(s.precio)}</span>
                {s.antes && s.antes > s.precio && <span className="text-lg text-white/50 line-through">{soles(s.antes)}</span>}
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href={`/producto/${s.slug}`} className="rounded-full bg-gradient-to-r from-sky-400 to-marca px-7 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/30 transition hover:brightness-110">Comprar ahora</Link>
                <Link href="/tienda" className="rounded-full border border-white/40 px-7 py-3 text-sm font-bold text-white transition hover:bg-white/10">Ver catálogo</Link>
              </div>
            </div>
            <div className="order-1 flex justify-center md:order-2">
              <div className="aspect-square w-44 overflow-hidden rounded-[2rem] bg-gradient-to-br from-white/15 to-white/[0.02] p-6 shadow-2xl shadow-sky-500/20 ring-1 ring-white/15 backdrop-blur sm:w-80 lg:w-96">
                {s.imagen
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={s.imagen} alt={s.nombre} className="h-full w-full object-contain drop-shadow-2xl" />
                  : <div className="flex h-full items-center justify-center"><svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.8"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></svg></div>}
              </div>
            </div>
          </div>
        </div>
      ))}
      {n > 1 && (
        <div className="absolute inset-x-0 bottom-5 flex justify-center gap-2">
          {slides.map((s, k) => (
            <button key={s.id} onClick={() => setI(k)} className={`h-1.5 rounded-full transition-all ${k === i ? "w-8 bg-gradient-to-r from-sky-300 to-marca" : "w-3 bg-white/40"}`} aria-label={`Ver ${s.nombre}`} />
          ))}
        </div>
      )}
    </section>
  );
}
