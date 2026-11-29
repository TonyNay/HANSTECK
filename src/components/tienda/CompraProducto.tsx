"use client";

import { useState } from "react";
import { BotonAgregar, useCarrito, type ItemCarrito } from "./Carrito";

export default function CompraProducto({ producto, consulta }: { producto: Omit<ItemCarrito, "cantidad">; consulta: string }) {
  const [cantidad, setCantidad] = useState(1);
  const { agregar, abrir } = useCarrito();
  return (
    <div className="space-y-3">
      {producto.stock > 0 && (
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-600">Cantidad</span>
          <div className="flex items-center rounded-md border border-slate-300">
            <button className="px-3 py-2" onClick={() => setCantidad((c) => Math.max(1, c - 1))} aria-label="Menos">−</button>
            <span className="w-10 text-center font-semibold">{cantidad}</span>
            <button className="px-3 py-2 disabled:opacity-30" disabled={cantidad >= producto.stock} onClick={() => setCantidad((c) => Math.min(producto.stock, c + 1))} aria-label="Más">+</button>
          </div>
        </div>
      )}
      <BotonAgregar producto={producto} cantidad={cantidad} grande />
      {producto.stock > 0 && (
        <button onClick={() => { agregar(producto, cantidad); abrir(); }} className="w-full rounded-md border-2 border-navy py-3 text-base font-bold text-navy transition hover:bg-navy hover:text-white">
          Comprar ahora
        </button>
      )}
      <a href={consulta} target="_blank" rel="noopener" className="flex w-full items-center justify-center gap-2 rounded-md bg-[#25D366] py-3 text-sm font-bold text-white hover:bg-[#1da851]">
        Consultar por WhatsApp
      </a>
    </div>
  );
}
