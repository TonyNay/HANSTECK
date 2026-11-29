"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { soles } from "@/lib/config";
import type { PuntoEntrega } from "@/lib/types";

export type ItemCarrito = { id: number; nombre: string; slug: string; precio: number; imagen: string | null; stock: number; cantidad: number };
type Ctx = {
  items: ItemCarrito[];
  agregar: (p: Omit<ItemCarrito, "cantidad">, cantidad?: number) => void;
  cambiar: (id: number, cantidad: number) => void;
  vaciar: () => void;
  abrir: () => void;
  unidades: number;
  total: number;
};

const CarritoCtx = createContext<Ctx | null>(null);
export const useCarrito = () => {
  const c = useContext(CarritoCtx);
  if (!c) throw new Error("useCarrito fuera de CarritoProvider");
  return c;
};

const CLAVE = "hansteck-carrito-v2";

export function CarritoProvider({ children, whatsapp, puntos }: { children: React.ReactNode; whatsapp: string; puntos: PuntoEntrega[] }) {
  const [items, setItems] = useState<ItemCarrito[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    try { const g = localStorage.getItem(CLAVE); if (g) setItems(JSON.parse(g)); } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem(CLAVE, JSON.stringify(items)); } catch {}
  }, [items]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2200);
    return () => clearTimeout(t);
  }, [aviso]);

  const valor = useMemo<Ctx>(() => ({
    items,
    agregar: (p, cantidad = 1) => {
      setItems((xs) => {
        const i = xs.findIndex((x) => x.id === p.id);
        if (i >= 0) return xs.map((x, j) => (j === i ? { ...x, ...p, cantidad: Math.min(p.stock, x.cantidad + cantidad) } : x));
        return [...xs, { ...p, cantidad: Math.min(p.stock, cantidad) }];
      });
      setAviso(p.nombre);
    },
    cambiar: (id, cantidad) => setItems((xs) => (cantidad <= 0 ? xs.filter((x) => x.id !== id) : xs.map((x) => (x.id === id ? { ...x, cantidad: Math.min(x.stock, cantidad) } : x)))),
    vaciar: () => setItems([]),
    abrir: () => setAbierto(true),
    unidades: items.reduce((s, x) => s + x.cantidad, 0),
    total: items.reduce((s, x) => s + x.cantidad * x.precio, 0),
  }), [items]);

  return (
    <CarritoCtx.Provider value={valor}>
      {children}
      {aviso && (
        <div className="fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-lg bg-navy-oscuro px-4 py-3 text-sm text-white shadow-2xl">
          <b>Agregado:</b> {aviso}
          <button onClick={() => setAbierto(true)} className="float-right font-semibold text-sky-300">Ver carrito</button>
        </div>
      )}
      {abierto && <Cajon whatsapp={whatsapp} puntos={puntos} cerrar={() => setAbierto(false)} />}
    </CarritoCtx.Provider>
  );
}

function Cajon({ whatsapp, puntos, cerrar }: { whatsapp: string; puntos: PuntoEntrega[]; cerrar: () => void }) {
  const { items, cambiar, vaciar, total, unidades } = useCarrito();
  const [nombre, setNombre] = useState("");
  const [punto, setPunto] = useState("");
  const [pago, setPago] = useState("Yape");

  const mensaje = [
    "Hola HansTeck 👋, quiero hacer este pedido:",
    ...items.map((x) => `• ${x.cantidad} x ${x.nombre} — ${soles(x.cantidad * x.precio)}`),
    `*Total: ${soles(total)}*`,
    nombre && `Nombre: ${nombre}`,
    punto && `Entrega en: ${punto}`,
    `Pago: ${pago}`,
  ].filter(Boolean).join("\n");

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/50" onClick={cerrar} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">Tu carrito <span className="text-sm font-normal text-slate-500">({unidades})</span></h2>
          <button onClick={cerrar} className="text-2xl leading-none text-slate-400 hover:text-slate-900" aria-label="Cerrar">×</button>
        </div>
        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <p className="text-slate-500">Tu carrito está vacío.</p>
            <Link href="/tienda" onClick={cerrar} className="rounded-md bg-navy px-5 py-2.5 text-sm font-semibold text-white">Ver productos</Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y overflow-y-auto px-5">
              {items.map((x) => (
                <li key={x.id} className="flex gap-3 py-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {x.imagen && <img src={x.imagen} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link href={`/producto/${x.slug}`} onClick={cerrar} className="line-clamp-2 text-sm font-medium text-slate-900 hover:underline">{x.nombre}</Link>
                    <span className="text-sm text-slate-500">{soles(x.precio)}</span>
                    <div className="mt-auto flex items-center justify-between">
                      <div className="flex items-center rounded border border-slate-300">
                        <button className="px-2.5 py-1" onClick={() => cambiar(x.id, x.cantidad - 1)} aria-label="Quitar uno">−</button>
                        <span className="w-8 text-center text-sm">{x.cantidad}</span>
                        <button className="px-2.5 py-1 disabled:opacity-30" disabled={x.cantidad >= x.stock} onClick={() => cambiar(x.id, x.cantidad + 1)} aria-label="Agregar uno">+</button>
                      </div>
                      <span className="font-semibold">{soles(x.cantidad * x.precio)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t bg-slate-50 px-5 py-4">
              <input className="input" placeholder="Tu nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
              {puntos.length > 0 && (
                <select className="input" value={punto} onChange={(e) => setPunto(e.target.value)}>
                  <option value="">Punto de entrega en Huaraz…</option>
                  {puntos.map((p) => <option key={p.id} value={p.nombre}>{p.nombre}{p.referencia ? ` · ${p.referencia}` : ""}</option>)}
                </select>
              )}
              <div className="grid grid-cols-3 gap-1.5 text-xs font-semibold">
                {["Yape", "Plin", "Efectivo"].map((m) => (
                  <button key={m} onClick={() => setPago(m)} className={`rounded-md border py-2 ${pago === m ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700"}`}>{m}</button>
                ))}
              </div>
              <div className="flex items-end justify-between pt-1"><span className="text-sm text-slate-600">Total</span><span className="text-2xl font-bold text-slate-900">{soles(total)}</span></div>
              <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener" className="flex w-full items-center justify-center gap-2 rounded-md bg-[#25D366] py-3.5 text-base font-bold text-white hover:bg-[#1da851]">
                Finalizar pedido por WhatsApp
              </a>
              <p className="text-center text-xs text-slate-500">Confirmamos stock y coordinamos la entrega. Pagas al recibir.</p>
              <button onClick={vaciar} className="w-full text-xs text-slate-400 underline">Vaciar carrito</button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

export function BotonCarrito() {
  const { unidades, abrir } = useCarrito();
  return (
    <button onClick={abrir} className="relative flex items-center gap-2 rounded-md px-2 py-2 text-slate-800 hover:bg-slate-100" aria-label="Abrir carrito">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6" /><circle cx="10" cy="20" r="1.3" /><circle cx="18" cy="20" r="1.3" /></svg>
      <span className="hidden text-sm font-medium sm:inline">Carrito</span>
      {unidades > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-marca px-1 text-[11px] font-bold text-white">{unidades}</span>}
    </button>
  );
}

export function BotonAgregar({ producto, cantidad = 1, grande = false }: { producto: Omit<ItemCarrito, "cantidad">; cantidad?: number; grande?: boolean }) {
  const { agregar } = useCarrito();
  if (producto.stock <= 0) {
    return <button disabled className={`w-full rounded-md bg-slate-200 font-semibold text-slate-500 ${grande ? "py-3.5 text-base" : "py-2 text-sm"}`}>Agotado</button>;
  }
  return (
    <button onClick={(e) => { e.preventDefault(); agregar(producto, cantidad); }}
      className={`w-full rounded-md bg-navy font-semibold text-white transition hover:bg-marca ${grande ? "py-3.5 text-base" : "py-2 text-sm"}`}>
      Agregar al carrito
    </button>
  );
}
