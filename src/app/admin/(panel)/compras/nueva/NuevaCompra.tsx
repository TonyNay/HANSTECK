"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { crearOrden, type ItemOrden } from "../../../acciones-gestion";
import { soles } from "@/lib/config";

type P = { id: number; nombre: string; precio_costo: number; stock: number; codigo_barra: string | null };

export default function NuevaCompra({ productos, proveedores }: { productos: P[]; proveedores: { id: number; nombre: string }[] }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [items, setItems] = useState<ItemOrden[]>([]);
  const [buscar, setBuscar] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [notas, setNotas] = useState("");
  const [recibida, setRecibida] = useState(true);
  const [error, setError] = useState("");

  const q = buscar.trim().toLowerCase();
  const sugeridos = q
    ? productos.filter((p) => (p.nombre.toLowerCase().includes(q) || p.codigo_barra === buscar.trim()) && !items.some((i) => i.producto_id === p.id)).slice(0, 6)
    : [];
  const agregar = (p: P) => {
    setItems((xs) => [...xs, { producto_id: p.id, cantidad: 1, costo_unitario: Number(p.precio_costo) }]);
    setBuscar("");
  };
  const editar = (k: number, c: Partial<ItemOrden>) => setItems((xs) => xs.map((x, j) => (j === k ? { ...x, ...c } : x)));
  const total = items.reduce((s, i) => s + i.cantidad * i.costo_unitario, 0);

  const guardar = () => {
    setError("");
    iniciar(async () => {
      const r = await crearOrden({ proveedor_id: proveedor ? Number(proveedor) : null, notas, items, recibida });
      if (r.error) return setError(r.error);
      router.push("/admin/compras");
    });
  };

  return (
    <div className="max-w-2xl space-y-4">
      <Link href="/admin/compras" className="text-sm text-slate-500">← Pedidos a proveedores</Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Nuevo pedido a proveedor</h1>
        <p className="text-sm text-slate-500">Registra lo que compraste. Si ya lo recibiste, el stock se suma al instante.</p>
      </div>

      <section className="tarjeta space-y-3">
        <div className="flex gap-2">
          <select className="input" value={proveedor} onChange={(e) => setProveedor(e.target.value)}>
            <option value="">Proveedor (opcional)</option>
            {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
          <Link href="/admin/proveedores" className="btn-secundario whitespace-nowrap px-3">+ Nuevo</Link>
        </div>
        <div className="relative">
          <input className="input" placeholder="Buscar producto o escanear código…" value={buscar} onChange={(e) => setBuscar(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && sugeridos[0]) { e.preventDefault(); agregar(sugeridos[0]); } }} />
          {sugeridos.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border bg-white shadow-lg">
              {sugeridos.map((p) => (
                <li key={p.id}><button className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => agregar(p)}>
                  <span>{p.nombre}</span><span className="text-slate-500">stock {p.stock}</span></button></li>
              ))}
            </ul>
          )}
        </div>
        {items.length === 0 && <p className="text-sm text-slate-500">Agrega los productos que compraste. ¿Producto nuevo? Créalo primero en <Link className="underline" href="/admin/productos/nuevo">Productos</Link>.</p>}
        {items.map((it, k) => {
          const p = productos.find((x) => x.id === it.producto_id)!;
          return (
            <div key={it.producto_id} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{p.nombre}</span>
              <input type="number" min={1} value={it.cantidad} onChange={(e) => editar(k, { cantidad: Math.max(1, Number(e.target.value)) })} className="input w-16 px-2 text-center" aria-label="Cantidad" />
              <span className="text-slate-400">× S/</span>
              <input type="number" min={0} step="0.1" value={it.costo_unitario} onChange={(e) => editar(k, { costo_unitario: Number(e.target.value) })} className="input w-20 px-2 text-right" aria-label="Costo unitario" />
              <button className="px-1 text-red-500" onClick={() => setItems((xs) => xs.filter((_, j) => j !== k))} aria-label="Quitar">✕</button>
            </div>
          );
        })}
        <p className="flex justify-between border-t pt-2 font-bold"><span>Total</span><span>{soles(total)}</span></p>
        <input className="input" placeholder="Notas (ej. pagado con Yape, llega el lunes)" value={notas} onChange={(e) => setNotas(e.target.value)} />
        <div className="flex gap-2 text-sm">
          <button onClick={() => setRecibida(true)} className={`flex-1 rounded-lg border px-3 py-2 ${recibida ? "border-marca bg-marca/10 font-semibold text-marca" : ""}`}>Ya la recibí</button>
          <button onClick={() => setRecibida(false)} className={`flex-1 rounded-lg border px-3 py-2 ${!recibida ? "border-marca bg-marca/10 font-semibold text-marca" : ""}`}>Pedido por llegar</button>
        </div>
      </section>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button className="btn-primario w-full py-3 text-base" disabled={pendiente || items.length === 0} onClick={guardar}>
        {pendiente ? "Guardando…" : recibida ? `Registrar y sumar al stock · ${soles(total)}` : `Guardar pedido · ${soles(total)}`}
      </button>
    </div>
  );
}
