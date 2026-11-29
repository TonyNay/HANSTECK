"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { registrarVenta } from "../../../actions";
import { CANALES, METODOS_PAGO, soles } from "@/lib/config";

type P = { id: number; nombre: string; precio_venta: number; stock: number };
type Linea = { producto_id: number; cantidad: number; precio_unitario: number };

export default function NuevaVenta({ productos, puntos }: { productos: P[]; puntos: { id: number; nombre: string }[] }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [buscar, setBuscar] = useState("");
  const [canal, setCanal] = useState<string>("whatsapp");
  const [pago, setPago] = useState<string>("yape");
  const [punto, setPunto] = useState<string>("");
  const [cliente, setCliente] = useState("");
  const [telefono, setTelefono] = useState("");
  const [notas, setNotas] = useState("");
  const [estado, setEstado] = useState("entregada");
  const [error, setError] = useState("");

  const total = lineas.reduce((s, l) => s + l.cantidad * l.precio_unitario, 0);
  const sugeridos = buscar.trim()
    ? productos.filter((p) => p.nombre.toLowerCase().includes(buscar.toLowerCase()) && !lineas.some((l) => l.producto_id === p.id)).slice(0, 6)
    : [];

  const agregar = (p: P) => {
    setLineas((ls) => [...ls, { producto_id: p.id, cantidad: 1, precio_unitario: Number(p.precio_venta) }]);
    setBuscar("");
  };
  const editar = (i: number, cambios: Partial<Linea>) => setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, ...cambios } : l)));

  const guardar = () => {
    setError("");
    if (lineas.length === 0) return setError("Agrega al menos un producto");
    iniciar(async () => {
      const r = await registrarVenta({
        items: lineas, canal, metodo_pago: pago, punto_entrega_id: punto ? Number(punto) : null,
        cliente_nombre: cliente, cliente_telefono: telefono, notas, estado,
      });
      if (r.error) return setError(r.error);
      router.push("/admin/ventas");
    });
  };

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Registrar venta</h1>

      <section className="tarjeta space-y-3">
        <div className="relative">
          <input className="input" placeholder="Buscar producto para agregar…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          {sugeridos.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border bg-white shadow-lg">
              {sugeridos.map((p) => (
                <li key={p.id}>
                  <button className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-gray-50" onClick={() => agregar(p)}>
                    <span>{p.nombre}</span><span className="text-gray-500">{soles(p.precio_venta)} · stock {p.stock}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {lineas.length === 0 && <p className="text-sm text-gray-500">Busca y agrega los productos vendidos.</p>}
        {lineas.map((l, i) => {
          const p = productos.find((x) => x.id === l.producto_id)!;
          return (
            <div key={l.producto_id} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{p.nombre}</span>
              <input type="number" min={1} max={p.stock} value={l.cantidad} onChange={(e) => editar(i, { cantidad: Math.max(1, Math.min(p.stock, Number(e.target.value))) })} className="input w-16 px-2 text-center" aria-label="Cantidad" />
              <span className="text-gray-400">×</span>
              <input type="number" step="0.5" min={0} value={l.precio_unitario} onChange={(e) => editar(i, { precio_unitario: Number(e.target.value) })} className="input w-20 px-2 text-right" aria-label="Precio" />
              <button className="px-1 text-red-500" onClick={() => setLineas((ls) => ls.filter((_, j) => j !== i))} aria-label="Quitar">✕</button>
            </div>
          );
        })}
        <p className="flex justify-between border-t pt-2 font-bold"><span>Total</span><span>{soles(total)}</span></p>
      </section>

      <section className="tarjeta grid grid-cols-2 gap-3">
        <Selector label="Canal" valor={canal} set={setCanal} opciones={CANALES} />
        <Selector label="Pago" valor={pago} set={setPago} opciones={METODOS_PAGO} />
        <label className="col-span-2 space-y-1">
          <span className="text-xs font-medium text-gray-600">Punto de entrega</span>
          <select className="input" value={punto} onChange={(e) => setPunto(e.target.value)}>
            <option value="">—</option>
            {puntos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
        <input className="input" placeholder="Cliente (opcional)" value={cliente} onChange={(e) => setCliente(e.target.value)} />
        <input className="input" placeholder="Celular (opcional)" value={telefono} onChange={(e) => setTelefono(e.target.value)} inputMode="tel" />
        <input className="input col-span-2" placeholder="Notas" value={notas} onChange={(e) => setNotas(e.target.value)} />
        <div className="col-span-2 flex gap-2 text-sm">
          {["entregada", "pendiente"].map((e) => (
            <button key={e} onClick={() => setEstado(e)} className={`flex-1 rounded-lg border px-3 py-2 capitalize ${estado === e ? "border-marca bg-marca/10 font-semibold text-marca" : ""}`}>
              {e === "entregada" ? "Ya entregada" : "Por entregar"}
            </button>
          ))}
        </div>
      </section>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button className="btn-primario w-full py-3 text-base" onClick={guardar} disabled={pendiente}>
        {pendiente ? "Guardando…" : `Guardar venta · ${soles(total)}`}
      </button>
    </div>
  );
}

function Selector({ label, valor, set, opciones }: { label: string; valor: string; set: (v: string) => void; opciones: readonly string[] }) {
  return (
    <label className="space-y-1">
      <span className="text-xs font-medium text-gray-600">{label}</span>
      <select className="input capitalize" value={valor} onChange={(e) => set(e.target.value)}>
        {opciones.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}
