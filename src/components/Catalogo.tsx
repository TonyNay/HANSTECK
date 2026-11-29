"use client";

import { useEffect, useMemo, useState } from "react";
import { soles } from "@/lib/config";
import type { Categoria, ProductoPublico, PuntoEntrega } from "@/lib/types";

type Carrito = Record<number, number>; // producto_id -> cantidad

export default function Catalogo({
  categorias, productos, puntos, whatsapp,
}: { categorias: Categoria[]; productos: ProductoPublico[]; puntos: PuntoEntrega[]; whatsapp: string }) {
  const [categoria, setCategoria] = useState<number | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [carrito, setCarrito] = useState<Carrito>({});
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [punto, setPunto] = useState("");

  useEffect(() => {
    try {
      const guardado = localStorage.getItem("hansteck-carrito");
      if (guardado) setCarrito(JSON.parse(guardado));
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem("hansteck-carrito", JSON.stringify(carrito)); } catch {}
  }, [carrito]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return productos.filter(
      (p) =>
        (categoria === null || p.categoria_id === categoria) &&
        (!q || `${p.nombre} ${p.marca ?? ""} ${p.descripcion ?? ""}`.toLowerCase().includes(q)),
    );
  }, [productos, categoria, busqueda]);

  const lineas = Object.entries(carrito)
    .map(([id, cant]) => ({ p: productos.find((x) => x.id === Number(id)), cant }))
    .filter((l): l is { p: ProductoPublico; cant: number } => Boolean(l.p) && l.cant > 0);
  const total = lineas.reduce((s, l) => s + l.cant * l.p.precio_venta, 0);
  const unidades = lineas.reduce((s, l) => s + l.cant, 0);

  const cambiar = (p: ProductoPublico, delta: number) =>
    setCarrito((c) => {
      const n = Math.max(0, Math.min(p.stock, (c[p.id] ?? 0) + delta));
      const copia = { ...c };
      if (n === 0) delete copia[p.id]; else copia[p.id] = n;
      return copia;
    });

  const enlaceWsp = (texto: string) => `https://wa.me/${whatsapp}?text=${encodeURIComponent(texto)}`;

  const mensajePedido = () => {
    const items = lineas.map((l) => `• ${l.cant} x ${l.p.nombre} (${soles(l.p.precio_venta)})`).join("\n");
    return [
      "Hola HansTeck, quiero hacer este pedido:",
      items,
      `Total: ${soles(total)}`,
      nombre && `Nombre: ${nombre}`,
      punto && `Punto de entrega: ${punto}`,
    ].filter(Boolean).join("\n");
  };

  return (
    <section className="mx-auto max-w-6xl px-4 pb-28 pt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input className="input sm:max-w-xs" placeholder="Buscar producto…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <Chip activo={categoria === null} onClick={() => setCategoria(null)}>Todo</Chip>
          {categorias.map((c) => (
            <Chip key={c.id} activo={categoria === c.id} onClick={() => setCategoria(c.id)}>{c.nombre}</Chip>
          ))}
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="mt-10 text-center text-gray-500">No encontramos productos. Escríbenos por WhatsApp y te lo conseguimos.</p>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {visibles.map((p) => {
            const agotado = p.stock <= 0;
            const enCarrito = carrito[p.id] ?? 0;
            return (
              <article key={p.id} className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="relative aspect-square bg-gray-100">
                  {p.imagen_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.imagen_url} alt={p.nombre} className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-4xl text-gray-300">📦</div>
                  )}
                  {p.precio_antes && p.precio_antes > p.precio_venta && (
                    <span className="absolute left-2 top-2 rounded-md bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
                      -{Math.round((1 - p.precio_venta / p.precio_antes) * 100)}%
                    </span>
                  )}
                  {agotado && <span className="absolute inset-0 flex items-center justify-center bg-white/70 font-bold text-gray-700">Agotado</span>}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <h3 className="text-sm font-semibold leading-snug">{p.nombre}</h3>
                  {p.descripcion && <p className="line-clamp-2 text-xs text-gray-500">{p.descripcion}</p>}
                  <div className="mt-auto pt-2">
                    {p.precio_antes && p.precio_antes > p.precio_venta && (
                      <span className="mr-1 text-xs text-gray-400 line-through">{soles(p.precio_antes)}</span>
                    )}
                    <span className="text-lg font-bold text-marca">{soles(p.precio_venta)}</span>
                    {!agotado && p.stock <= 3 && <p className="text-xs text-orange-600">¡Quedan {p.stock}!</p>}
                  </div>
                  {agotado ? (
                    <a className="btn-secundario mt-2 text-xs" href={enlaceWsp(`Hola HansTeck, ¿cuándo vuelve a llegar "${p.nombre}"?`)} target="_blank">
                      Avísame cuando llegue
                    </a>
                  ) : enCarrito > 0 ? (
                    <div className="mt-2 flex items-center justify-between rounded-lg border border-marca">
                      <button className="px-3 py-1.5 text-lg font-bold text-marca" onClick={() => cambiar(p, -1)} aria-label="Quitar uno">−</button>
                      <span className="text-sm font-semibold">{enCarrito}</span>
                      <button className="px-3 py-1.5 text-lg font-bold text-marca disabled:opacity-30" onClick={() => cambiar(p, 1)} disabled={enCarrito >= p.stock} aria-label="Agregar uno">+</button>
                    </div>
                  ) : (
                    <button className="btn-primario mt-2" onClick={() => cambiar(p, 1)}>Agregar</button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {unidades > 0 && (
        <button onClick={() => setAbierto(true)} className="btn-wsp fixed inset-x-4 bottom-4 z-20 py-3 text-base shadow-lg sm:inset-x-auto sm:right-6">
          🛒 Ver pedido ({unidades}) · {soles(total)}
        </button>
      )}

      {abierto && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setAbierto(false)}>
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Tu pedido</h2>
              <button onClick={() => setAbierto(false)} className="text-2xl text-gray-400" aria-label="Cerrar">×</button>
            </div>
            <ul className="mt-3 divide-y">
              {lineas.map((l) => (
                <li key={l.p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="flex-1">{l.p.nombre}</span>
                  <span className="flex items-center gap-2">
                    <button className="h-7 w-7 rounded border" onClick={() => cambiar(l.p, -1)}>−</button>
                    {l.cant}
                    <button className="h-7 w-7 rounded border" onClick={() => cambiar(l.p, 1)}>+</button>
                  </span>
                  <span className="w-20 text-right font-semibold">{soles(l.cant * l.p.precio_venta)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between border-t pt-3 text-base font-bold">
              <span>Total</span><span>{soles(total)}</span>
            </p>
            <div className="mt-4 space-y-3">
              <input className="input" placeholder="Tu nombre (opcional)" value={nombre} onChange={(e) => setNombre(e.target.value)} />
              {puntos.length > 0 && (
                <select className="input" value={punto} onChange={(e) => setPunto(e.target.value)}>
                  <option value="">¿Dónde te lo entregamos? (opcional)</option>
                  {puntos.map((pt) => (
                    <option key={pt.id} value={pt.nombre}>{pt.nombre}{pt.referencia ? ` · ${pt.referencia}` : ""}</option>
                  ))}
                </select>
              )}
              <a className="btn-wsp w-full py-3 text-base" href={enlaceWsp(mensajePedido())} target="_blank">
                Enviar pedido por WhatsApp
              </a>
              <p className="text-center text-xs text-gray-500">Coordinamos la entrega por WhatsApp. Pagas con Yape, Plin o efectivo.</p>
              <button className="w-full text-xs text-gray-400 underline" onClick={() => { setCarrito({}); setAbierto(false); }}>Vaciar pedido</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-medium transition ${
        activo ? "border-marca bg-marca text-white" : "border-gray-300 bg-white text-gray-700 hover:border-marca"
      }`}
    >
      {children}
    </button>
  );
}
