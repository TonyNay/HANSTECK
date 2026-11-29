"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { GrupoMenu, ItemMenu } from "@/lib/permisos";

type Props = {
  menu: GrupoMenu[];
  movil: ItemMenu[];
  usuario: { nombre: string; rol: string; iniciales: string };
  alertas: { correcciones: number; pendientes: number; stockBajo: number; pedidosWeb: number };
  cerrarSesion: () => Promise<void>;
  children: React.ReactNode;
};

function activo(href: string, ruta: string, qs: string) {
  const [base, query] = href.split("?");
  if (query) return ruta === base && qs.includes(query);
  if (base === "/admin") return ruta === "/admin";
  return ruta === base || (ruta.startsWith(base + "/") && !["/admin/ventas", "/admin/compras", "/admin/caja"].includes(base));
}

export default function Shell({ menu, movil, usuario, alertas, cerrarSesion, children }: Props) {
  const ruta = usePathname();
  const qs = useSearchParams().toString();
  const [abierto, setAbierto] = useState(false);
  useEffect(() => setAbierto(false), [ruta, qs]);

  const actual = menu.flatMap((g) => g.items.map((i) => ({ ...i, grupo: g.titulo }))).find((i) => activo(i.href, ruta, qs));
  const insignia = (href: string) =>
    href === "/admin/ventas/pedidos-web" ? alertas.pedidosWeb : href === "/admin/ventas/correcciones" ? alertas.correcciones : href === "/admin/ventas" ? alertas.pendientes : href === "/admin/reportes?tipo=stock" ? alertas.stockBajo : 0;

  const lateral = (
    <div className="flex h-full flex-col">
      <Link href="/admin" className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-md bg-marca text-sm font-black text-white">HT</span>
        <span>
          <span className="block text-base font-bold tracking-tight text-white">HansTeck</span>
          <span className="block text-[11px] uppercase tracking-widest text-white/50">Sistema de gestión</span>
        </span>
      </Link>
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {menu.map((g) => (
          <div key={g.titulo} className="mb-4">
            <p className="mb-1 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-white/40">
              <span className="w-3 text-center">{g.icono}</span>{g.titulo}
            </p>
            {g.items.map((i) => {
              const on = activo(i.href, ruta, qs);
              const n = insignia(i.href);
              return (
                <Link key={i.href} href={i.href}
                  className={`flex items-center justify-between rounded-md px-3 py-2 pl-8 text-sm transition ${on ? "bg-marca font-semibold text-white" : "text-white/75 hover:bg-white/5 hover:text-white"}`}>
                  {i.texto}
                  {n > 0 && <span className={`rounded-full px-1.5 text-[10px] font-bold ${on ? "bg-white text-marca" : "bg-amber-400 text-navy"}`}>{n}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-md px-2 py-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white">{usuario.iniciales}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-white">{usuario.nombre}</span>
            <span className="block text-[11px] text-white/50">{usuario.rol}</span>
          </span>
        </div>
        <form action={cerrarSesion}>
          <button className="w-full rounded-md px-3 py-2 text-left text-sm text-white/60 hover:bg-white/5 hover:text-white">Cerrar sesión</button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 bg-navy lg:block">{lateral}</aside>

      {abierto && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setAbierto(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-navy shadow-2xl">{lateral}</aside>
        </div>
      )}

      <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
        <button onClick={() => setAbierto(true)} className="-ml-1 rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Abrir menú">☰</button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold uppercase tracking-widest text-slate-400">{actual?.grupo ?? "HansTeck"}</p>
          <p className="truncate text-sm font-semibold text-slate-900">{actual?.texto ?? ""}</p>
        </div>
        <Link href="/" target="_blank" className="hidden text-xs font-medium text-slate-500 hover:text-marca sm:block">Ver tienda ↗</Link>
        <Link href="/admin/ventas/nueva" className="btn-azul hidden px-3 py-1.5 text-xs sm:inline-flex">+ Nueva venta</Link>
      </header>

      <main className="panel-contenido mx-auto max-w-7xl p-4 pb-24 sm:p-6 lg:pb-6">{children}</main>

      <nav className="no-print fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white lg:hidden">
        {movil.map((m) => (
          <Link key={m.href} href={m.href} className={`flex-1 py-2.5 text-center text-[11px] font-medium ${activo(m.href, ruta, qs) ? "text-marca" : "text-slate-600"}`}>{m.texto}</Link>
        ))}
        <button onClick={() => setAbierto(true)} className="flex-1 py-2.5 text-center text-[11px] font-medium text-slate-600">Más ☰</button>
      </nav>
    </div>
  );
}
