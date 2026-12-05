"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { crearPedidoWeb } from "@/app/(tienda)/acciones";
import { mensajePedido } from "./mensajes";
import { soles, supabaseConfigurado } from "@/lib/config";
import { crearClienteNavegador } from "@/lib/supabase/client";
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

const BLOQUEANTES = ["Escribe tu nombre", "El carrito está vacío", "Demasiados productos", "ya no están disponibles"];

function Cajon({ whatsapp, puntos, cerrar }: { whatsapp: string; puntos: PuntoEntrega[]; cerrar: () => void }) {
  const { items, cambiar, vaciar, total, unidades } = useCarrito();
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [punto, setPunto] = useState("");
  const [pago, setPago] = useState("Yape");
  const [notas, setNotas] = useState("");
  const [cuenta, setCuenta] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState<{ id: number | null; url: string } | null>(null);

  // Si el cliente tiene cuenta, se rellenan sus datos
  useEffect(() => {
    if (!supabaseConfigurado) return;
    const sb = crearClienteNavegador();
    sb.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      setCuenta(user.email ?? "tu cuenta");
      const { data } = await sb.from("cuentas_clientes").select("nombre, telefono").eq("id", user.id).maybeSingle();
      if (data?.nombre) setNombre((n) => n || data.nombre);
      if (data?.telefono) setTelefono((t) => t || data.telefono);
    }).catch(() => {});
  }, []);

  const puntoSel = puntos.find((p) => String(p.id) === punto);
  const mensaje = (id: number | null) => mensajePedido({
    origen: window.location.origin, numero: id,
    items: items.map((x) => ({ nombre: x.nombre, slug: x.slug, cantidad: x.cantidad, precio: x.precio })),
    total, nombre: nombre.trim(), telefono: telefono.trim(), punto: puntoSel?.nombre ?? null, pago, notas: notas.trim(),
  });

  const finalizar = async () => {
    setError("");
    if (!nombre.trim()) return setError("Escribe tu nombre para coordinar la entrega.");
    setEnviando(true);
    const ventana = window.open("", "_blank");
    const r = await crearPedidoWeb({
      items: items.map((x) => ({ producto_id: x.id, cantidad: x.cantidad })),
      nombre, telefono, punto_entrega_id: puntoSel ? puntoSel.id : null, metodo_pago: pago, notas,
    }).catch(() => ({ error: "red" } as { id?: number; error?: string }));
    setEnviando(false);
    if (r.error && BLOQUEANTES.some((b) => r.error!.includes(b))) {
      ventana?.close();
      return setError(r.error);
    }
    const url = `https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje(r.id ?? null))}`;
    if (ventana) ventana.location.href = url; else window.location.href = url;
    setListo({ id: r.id ?? null, url });
    vaciar();
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/50" onClick={cerrar} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="fondo-marca flex items-center justify-between px-5 py-4 text-white">
          <h2 className="text-lg font-bold">Tu carrito <span className="text-sm font-normal text-sky-200">({unidades})</span></h2>
          <button onClick={cerrar} className="text-2xl leading-none text-white/60 hover:text-white" aria-label="Cerrar">×</button>
        </div>
        {listo ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">✓</span>
            <p className="text-lg font-bold text-slate-900">{listo.id ? `¡Pedido W-${listo.id} registrado!` : "¡Pedido listo!"}</p>
            <p className="text-sm text-slate-600">Envía el mensaje de WhatsApp que se abrió para confirmar stock y coordinar la entrega.</p>
            <a href={listo.url} target="_blank" rel="noopener" className="btn-wsp w-full">Abrir WhatsApp otra vez</a>
            {cuenta ? <Link href="/cuenta" onClick={cerrar} className="text-sm font-medium text-marca">Ver mis pedidos</Link>
              : <Link href="/cuenta/ingresar" onClick={cerrar} className="text-sm text-slate-500 underline">Crea tu cuenta para seguir tus pedidos</Link>}
          </div>
        ) : items.length === 0 ? (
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
            <div className="space-y-2.5 border-t bg-slate-50 px-5 py-4">
              <p className="text-xs text-slate-600">
                {cuenta ? <>Comprando con tu cuenta <b>{cuenta}</b></> : <>Comprando como invitado · <Link href="/cuenta/ingresar" onClick={cerrar} className="font-semibold text-marca">Ingresar o crear cuenta</Link></>}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input className="input" placeholder="Tu nombre *" value={nombre} onChange={(e) => setNombre(e.target.value)} />
                <input className="input" placeholder="Celular" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
              </div>
              {puntos.length > 0 && (
                <select className="input" value={punto} onChange={(e) => setPunto(e.target.value)}>
                  <option value="">Punto de entrega en Huaraz…</option>
                  {puntos.map((p) => <option key={p.id} value={p.id}>{p.nombre}{p.referencia ? ` · ${p.referencia}` : ""}</option>)}
                </select>
              )}
              <div className="grid grid-cols-3 gap-1.5 text-xs font-semibold">
                {["Yape", "Plin", "Efectivo"].map((m) => (
                  <button key={m} onClick={() => setPago(m)} className={`rounded-md border py-2 ${pago === m ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700"}`}>{m}</button>
                ))}
              </div>
              <input className="input" placeholder="Nota (opcional): color, hora de entrega…" value={notas} onChange={(e) => setNotas(e.target.value)} />
              {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              <div className="flex items-end justify-between pt-1"><span className="text-sm text-slate-600">Total</span><span className="text-2xl font-bold text-slate-900">{soles(total)}</span></div>
              <button onClick={finalizar} disabled={enviando} className="flex w-full items-center justify-center gap-2 rounded-md bg-[#25D366] py-3.5 text-base font-bold text-white hover:bg-[#1da851] disabled:opacity-60">
                {enviando ? "Registrando pedido…" : "Finalizar pedido por WhatsApp"}
              </button>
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
      {unidades > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-marca px-1 text-[11px] font-bold text-white">{unidades}</span>}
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
      className={`w-full rounded-lg bg-gradient-to-r from-navy via-navy-claro to-marca bg-[length:200%_100%] bg-left font-semibold text-white transition-all duration-300 hover:bg-right hover:shadow-lg hover:shadow-marca/30 ${grande ? "py-3.5 text-base" : "py-2 text-sm"}`}>
      Agregar al carrito
    </button>
  );
}
