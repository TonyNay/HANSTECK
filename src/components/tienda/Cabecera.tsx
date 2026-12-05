"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BotonCarrito } from "./Carrito";
import EnlaceCuenta from "./EnlaceCuenta";
import { slugCategoria } from "./util";

export default function Cabecera({ categorias, whatsapp }: { categorias: { id: number; nombre: string }[]; whatsapp: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [menu, setMenu] = useState(false);
  const buscar = (e: React.FormEvent) => { e.preventDefault(); router.push(`/tienda${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`); setMenu(false); };

  return (
    <header className="sticky top-0 z-40 bg-white/95 shadow-[0_1px_0_#e2e8f0] backdrop-blur-md">
      <div className="bg-gradient-to-r from-black via-navy-oscuro to-navy text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-xs">
          <p className="truncate"><span className="font-semibold">Entregas en Huaraz</span> · Paga al recibir con Yape, Plin o efectivo</p>
          <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener" className="hidden shrink-0 font-semibold text-sky-300 hover:text-white sm:block">WhatsApp: +{whatsapp.replace(/^51/, "51 ")}</a>
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-6">
        <button onClick={() => setMenu(!menu)} className="-ml-2 rounded-md p-2 text-slate-800 lg:hidden" aria-label="Menú">☰</button>
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-navy via-marca to-sky-400 text-sm font-black text-white shadow-md shadow-marca/30">HT</span>
          <span className="text-xl font-black tracking-tight text-navy">HANS<span className="text-marca">TECK</span></span>
        </Link>
        <form onSubmit={buscar} className="relative hidden flex-1 md:block">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Qué estás buscando? Audífonos, cargadores, parlantes…"
            className="h-11 w-full rounded-full border border-slate-300 bg-slate-50 pl-5 pr-12 text-sm outline-none transition focus:border-navy focus:bg-white" />
          <button className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-navy to-marca text-white" aria-label="Buscar"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg></button>
        </form>
        <div className="ml-auto flex items-center gap-1">
          <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener" className="hidden items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 sm:flex">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#25D366] text-xs font-bold text-white">W</span> Ayuda
          </a>
          <EnlaceCuenta />
          <BotonCarrito />
        </div>
      </div>
      <nav className="fondo-marca hidden lg:block">
        <div className="mx-auto flex max-w-7xl items-center gap-1 px-4">
          <Link href="/tienda" className="px-3 py-3 text-sm font-semibold text-white hover:text-sky-300">Todos los productos</Link>
          {categorias.map((c) => (
            <Link key={c.id} href={`/tienda?categoria=${slugCategoria(c.nombre)}`} className="px-3 py-3 text-sm font-medium text-white/75 hover:text-sky-300">{c.nombre}</Link>
          ))}
          <Link href="/tienda?ofertas=1" className="my-1.5 ml-auto rounded-full bg-gradient-to-r from-sky-400 to-marca px-4 py-1.5 text-sm font-bold text-white shadow-md shadow-sky-500/30">Ofertas</Link>
        </div>
      </nav>
      {menu && (
        <div className="border-t border-slate-100 bg-white px-4 pb-4 lg:hidden">
          <form onSubmit={buscar} className="py-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar productos…" className="h-11 w-full rounded-full border border-slate-300 bg-slate-50 px-5 text-sm outline-none" />
          </form>
          <Link href="/tienda" onClick={() => setMenu(false)} className="block py-2.5 font-semibold text-slate-900">Todos los productos</Link>
          {categorias.map((c) => (
            <Link key={c.id} href={`/tienda?categoria=${slugCategoria(c.nombre)}`} onClick={() => setMenu(false)} className="block border-t border-slate-100 py-2.5 text-slate-700">{c.nombre}</Link>
          ))}
          <Link href="/tienda?ofertas=1" onClick={() => setMenu(false)} className="block border-t border-slate-100 py-2.5 font-bold text-red-600">Ofertas</Link>
        </div>
      )}
    </header>
  );
}
