"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { GrupoMenu, ItemMenu } from "@/lib/permisos";
import { Icono } from "./Iconos";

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

  // Bloques desplegables: se recuerda cuáles abrió el usuario; el bloque actual siempre se abre
  const grupoActual = actual?.grupo;
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try { const g = localStorage.getItem("ht-menu"); if (g) setAbiertos(JSON.parse(g)); } catch {}
  }, []);
  const alternar = (t: string) => setAbiertos((a) => {
    const n = { ...a, [t]: !(a[t] ?? t === grupoActual) };
    try { localStorage.setItem("ht-menu", JSON.stringify(n)); } catch {}
    return n;
  });
  const estaAbierto = (t: string) => abiertos[t] ?? t === grupoActual;
  // Al entrar a una sección de otro bloque, ese bloque se despliega
  useEffect(() => { if (grupoActual) setAbiertos((a) => (a[grupoActual] ? a : { ...a, [grupoActual]: true })); }, [grupoActual]);
  const totalGrupo = (g: GrupoMenu) => g.items.reduce((s, i) => s + insignia(i.href), 0);

  const lateral = (
    <div className="flex h-full flex-col">
      <Link href="/admin" className="flex items-center gap-3 px-5 py-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-marca text-sm font-black text-white shadow-lg shadow-sky-500/30">HT</span>
        <span>
          <span className="block text-base font-bold tracking-tight text-white">Hans<span className="text-sky-300">Teck</span></span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.2em] text-white/45">Sistema de gestión</span>
        </span>
      </Link>
      <div className="mx-5 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {menu.map((g) => {
          const unico = g.items.length === 1;
          const on = g.titulo === grupoActual;
          const abierto = estaAbierto(g.titulo);
          const n = totalGrupo(g);
          if (unico) {
            const i = g.items[0];
            const act = activo(i.href, ruta, qs);
            return (
              <Link key={g.titulo} href={i.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${act ? "bg-gradient-to-r from-marca to-sky-500 text-white shadow-md shadow-marca/30" : "text-white/75 hover:bg-white/[0.06] hover:text-white"}`}>
                <Icono nombre={g.titulo} />{g.titulo === "Inicio" ? "Panel principal" : i.texto}
              </Link>
            );
          }
          return (
            <div key={g.titulo} className={`rounded-lg ${on ? "bg-white/[0.04]" : ""}`}>
              <button type="button" onClick={() => alternar(g.titulo)} aria-expanded={abierto}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${on ? "text-white" : "text-white/75 hover:bg-white/[0.06] hover:text-white"}`}>
                <span className={on ? "text-sky-300" : ""}><Icono nombre={g.titulo} /></span>
                <span className="flex-1 text-left">{g.titulo}</span>
                {!abierto && n > 0 && <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-navy">{n}</span>}
                <span className={`text-white/40 transition-transform duration-200 ${abierto ? "rotate-180" : ""}`}><Icono nombre="flecha" className="h-4 w-4" /></span>
              </button>
              <div className={`grid transition-all duration-200 ${abierto ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                <div className="overflow-hidden">
                  <div className="relative ml-[22px] space-y-0.5 border-l border-white/10 py-1 pl-3 pr-1">
                    {g.items.map((i) => {
                      const act = activo(i.href, ruta, qs);
                      const k = insignia(i.href);
                      return (
                        <Link key={i.href} href={i.href} tabIndex={abierto ? 0 : -1}
                          className={`relative flex items-center justify-between rounded-md px-3 py-2 text-[13px] transition ${act ? "bg-gradient-to-r from-marca to-sky-500 font-semibold text-white shadow-md shadow-marca/25" : "text-white/65 hover:bg-white/[0.06] hover:text-white"}`}>
                          {act && <span className="absolute -left-[13px] top-1/2 h-4 w-0.5 -translate-y-1/2 rounded bg-sky-300" />}
                          {i.texto}
                          {k > 0 && <span className={`rounded-full px-1.5 text-[10px] font-bold ${act ? "bg-white text-marca" : "bg-amber-400 text-navy"}`}>{k}</span>}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </nav>
      <div className="m-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/perfil" title="Mi perfil: cambiar mi nombre" className="flex min-w-0 flex-1 items-center gap-3 rounded-md transition hover:opacity-80">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-marca text-xs font-bold text-white">{usuario.iniciales}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-white">{usuario.nombre}</span>
              <span className="block text-[11px] text-sky-200/70">{usuario.rol}</span>
            </span>
          </Link>
          <form action={cerrarSesion}>
            <button className="rounded-md p-2 text-white/50 transition hover:bg-white/10 hover:text-white" title="Cerrar sesión" aria-label="Cerrar sesión"><Icono nombre="salir" className="h-4 w-4" /></button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="no-print fondo-panel fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{lateral}</aside>

      {abierto && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-oscuro/60 backdrop-blur-sm" onClick={() => setAbierto(false)} />
          <aside className="fondo-panel absolute inset-y-0 left-0 w-72 shadow-2xl">{lateral}</aside>
        </div>
      )}

      <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-6">
        <button onClick={() => setAbierto(true)} className="-ml-1 rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Abrir menú"><Icono nombre="menu" className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold uppercase tracking-widest text-marca">{actual?.grupo ?? "HansTeck"}</p>
          <p className="truncate text-sm font-semibold text-slate-900">{actual?.texto ?? ""}</p>
        </div>
        <span className="hidden text-xs text-slate-400 md:block">{new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Lima" })}</span>
        <Link href="/" target="_blank" className="hidden items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-marca hover:text-marca sm:flex">Ver tienda <Icono nombre="tienda" className="h-3.5 w-3.5" /></Link>
        <Link href="/admin/ventas/nueva" className="btn-degradado hidden px-3.5 py-2 text-xs sm:inline-flex">+ Nueva venta</Link>
      </header>

      <main className="panel-contenido mx-auto max-w-7xl p-4 pb-24 sm:p-6 lg:pb-6">{children}</main>

      <nav className="no-print fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {movil.map((m) => (
          <Link key={m.href} href={m.href} className={`flex flex-1 flex-col items-center py-2 text-[11px] font-medium ${activo(m.href, ruta, qs) ? "text-marca" : "text-slate-600"}`}>
            <Icono nombre={{ Inicio: "Inicio", Vender: "Ventas", Ventas: "Reportes", Stock: "Inventario" }[m.texto] ?? "Inicio"} className="h-4 w-4" />{m.texto}
          </Link>
        ))}
        <button onClick={() => setAbierto(true)} className="flex flex-1 flex-col items-center py-2 text-[11px] font-medium text-slate-600"><Icono nombre="menu" className="h-4 w-4" />Menú</button>
      </nav>
    </div>
  );
}
