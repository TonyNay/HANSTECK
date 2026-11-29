"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { registrarVenta } from "../../../actions";
import { crearClienteRapido } from "../../../acciones-gestion";
import { CANALES, METODOS_PAGO, soles } from "@/lib/config";

type P = { id: number; nombre: string; precio_venta: number; stock: number; codigo_barra?: string | null };
type Cliente = { id: number; nombre: string; telefono: string | null; documento: string | null };
type Linea = { producto_id: number; cantidad: number; precio_unitario: number };

export default function NuevaVenta({ productos, puntos, clientes: clientesIniciales = [] }: { productos: P[]; puntos: { id: number; nombre: string }[]; clientes?: Cliente[] }) {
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
  const [clientes, setClientes] = useState<Cliente[]>(clientesIniciales);
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [buscarCliente, setBuscarCliente] = useState("");
  const [documento, setDocumento] = useState("");
  const [guardarCliente, setGuardarCliente] = useState(false);
  const [ventaId, setVentaId] = useState<number | null>(null);

  const clienteSel = clientes.find((c) => c.id === clienteId);
  const qc = buscarCliente.trim().toLowerCase();
  const clientesSugeridos = qc && !clienteSel
    ? clientes.filter((c) => c.nombre.toLowerCase().includes(qc) || (c.documento ?? "").includes(qc) || (c.telefono ?? "").includes(qc)).slice(0, 5)
    : [];
  const elegirCliente = (c: Cliente) => {
    setClienteId(c.id); setCliente(c.nombre); setTelefono(c.telefono ?? ""); setBuscarCliente("");
  };

  const total = lineas.reduce((s, l) => s + l.cantidad * l.precio_unitario, 0);
  const sugeridos = buscar.trim()
    ? productos.filter((p) => (p.nombre.toLowerCase().includes(buscar.toLowerCase()) || p.codigo_barra === buscar.trim()) && !lineas.some((l) => l.producto_id === p.id)).slice(0, 6)
    : [];
  // Lector de código de barras: escribe el código y presiona Enter
  const alPresionarEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const codigo = buscar.trim();
    const exacto = productos.find((p) => p.codigo_barra && p.codigo_barra === codigo);
    const yaEsta = exacto && lineas.findIndex((l) => l.producto_id === exacto.id);
    if (exacto && yaEsta !== undefined && yaEsta >= 0) {
      editar(yaEsta, { cantidad: Math.min(exacto.stock, lineas[yaEsta].cantidad + 1) });
      setBuscar("");
    } else if (exacto) agregar(exacto);
    else if (sugeridos[0]) agregar(sugeridos[0]);
  };

  const agregar = (p: P) => {
    setLineas((ls) => [...ls, { producto_id: p.id, cantidad: 1, precio_unitario: Number(p.precio_venta) }]);
    setBuscar("");
  };
  const editar = (i: number, cambios: Partial<Linea>) => setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, ...cambios } : l)));

  const guardar = () => {
    setError("");
    if (lineas.length === 0) return setError("Agrega al menos un producto");
    iniciar(async () => {
      let idCliente = clienteId;
      if (!idCliente && guardarCliente && cliente.trim()) {
        const c = await crearClienteRapido(cliente, telefono, documento);
        if (c.error) return setError("No se pudo guardar el cliente: " + c.error);
        if (c.cliente) { idCliente = c.cliente.id; setClientes((xs) => [...xs, c.cliente as Cliente]); }
      }
      const r = await registrarVenta({
        items: lineas, canal, metodo_pago: pago, punto_entrega_id: punto ? Number(punto) : null,
        cliente_nombre: cliente, cliente_telefono: telefono, notas, estado, cliente_id: idCliente,
      });
      if (r.error) return setError(r.error);
      setVentaId(r.id ?? null);
      router.refresh();
    });
  };

  if (ventaId) {
    return (
      <div className="tarjeta mx-auto max-w-md space-y-3 text-center">
        <p className="text-4xl">✅</p>
        <h1 className="text-xl font-bold">Venta #{ventaId} registrada</h1>
        <p className="text-sm text-gray-500">{soles(total)} · el stock ya se descontó</p>
        <a href={`/admin/ticket/${ventaId}`} className="btn-primario w-full">🧾 Ver / imprimir ticket</a>
        <button className="btn-secundario w-full" onClick={() => {
          setVentaId(null); setLineas([]); setCliente(""); setTelefono(""); setNotas(""); setClienteId(null); setDocumento(""); setGuardarCliente(false);
        }}>➕ Nueva venta</button>
        <a href="/admin/ventas" className="block text-sm text-gray-500 underline">Ir al listado de ventas</a>
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Registrar venta</h1>

      <section className="tarjeta space-y-3">
        <div className="relative">
          <input className="input" placeholder="Buscar producto o escanear código de barras…" value={buscar} onChange={(e) => setBuscar(e.target.value)} onKeyDown={alPresionarEnter} autoFocus />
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
        <div className="relative col-span-2 space-y-2">
          <span className="text-xs font-medium text-gray-600">Cliente (opcional)</span>
          {clienteSel ? (
            <div className="flex items-center justify-between rounded-lg border border-marca bg-marca/5 px-3 py-2 text-sm">
              <span><b>{clienteSel.nombre}</b> {clienteSel.telefono && `· ${clienteSel.telefono}`}</span>
              <button className="text-xs text-gray-500 underline" onClick={() => { setClienteId(null); setCliente(""); setTelefono(""); }}>cambiar</button>
            </div>
          ) : (
            <>
              <input className="input" placeholder="Buscar cliente guardado (nombre, DNI o celular)…" value={buscarCliente} onChange={(e) => setBuscarCliente(e.target.value)} />
              {clientesSugeridos.length > 0 && (
                <ul className="absolute z-10 w-full overflow-hidden rounded-lg border bg-white shadow-lg">
                  {clientesSugeridos.map((c) => (
                    <li key={c.id}><button className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50" onClick={() => elegirCliente(c)}>
                      {c.nombre} <span className="text-gray-500">{c.documento ?? ""} {c.telefono ?? ""}</span></button></li>
                  ))}
                </ul>
              )}
              <div className="grid grid-cols-2 gap-2">
                <input className="input" placeholder="…o escribe el nombre" value={cliente} onChange={(e) => setCliente(e.target.value)} />
                <input className="input" placeholder="Celular" value={telefono} onChange={(e) => setTelefono(e.target.value)} inputMode="tel" />
              </div>
              {cliente.trim() && (
                <label className="flex items-center gap-2 text-xs text-gray-600">
                  <input type="checkbox" checked={guardarCliente} onChange={(e) => setGuardarCliente(e.target.checked)} /> Guardar en mis clientes
                  {guardarCliente && <input className="input ml-2 py-1 text-xs" placeholder="DNI (opcional)" value={documento} onChange={(e) => setDocumento(e.target.value)} />}
                </label>
              )}
            </>
          )}
        </div>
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
