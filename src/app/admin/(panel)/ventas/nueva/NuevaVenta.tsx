"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { registrarVenta } from "../../../actions";
import { crearClienteRapido } from "../../../acciones-gestion";
import { Aviso } from "@/components/admin/ui";
import { CANALES, METODOS_PAGO, soles } from "@/lib/config";

type P = { id: number; nombre: string; precio_venta: number; stock: number; codigo_barra: string | null; imagen_url: string | null; categorias: { nombre: string } | null };
type Cliente = { id: number; nombre: string; telefono: string | null; documento: string | null };
type Linea = { producto_id: number; cantidad: number; precio_unitario: number };
type Base = {
  id: number; estado: string; canal: string; metodo_pago: string; punto_entrega_id: number | null; cliente_id: number | null;
  cliente_nombre: string | null; cliente_telefono: string | null; notas: string | null;
  venta_items: Linea[];
} | null;

export default function NuevaVenta({ productos, puntos, clientes: clientesIniciales, base, reemplaza, pedidoWeb = null }: {
  productos: P[]; puntos: { id: number; nombre: string }[]; clientes: Cliente[]; base: Base; reemplaza: boolean; pedidoWeb?: number | null;
}) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const stockDe = (id: number) => productos.find((p) => p.id === id)?.stock ?? 0;
  const [lineas, setLineas] = useState<Linea[]>(
    () => (base?.venta_items ?? [])
      .filter((l) => stockDe(l.producto_id) > 0)
      .map((l) => ({ ...l, cantidad: Math.min(l.cantidad, stockDe(l.producto_id)), precio_unitario: Number(l.precio_unitario) })),
  );
  const [buscar, setBuscar] = useState("");
  const [canal, setCanal] = useState(base?.canal ?? "whatsapp");
  const [pago, setPago] = useState(base?.metodo_pago ?? "yape");
  const [punto, setPunto] = useState(base?.punto_entrega_id ? String(base.punto_entrega_id) : "");
  const [clientes, setClientes] = useState(clientesIniciales);
  const [clienteId, setClienteId] = useState<number | null>(base?.cliente_id ?? null);
  const [cliente, setCliente] = useState(base?.cliente_nombre ?? "");
  const [telefono, setTelefono] = useState(base?.cliente_telefono ?? "");
  const [documento, setDocumento] = useState("");
  const [guardarCliente, setGuardarCliente] = useState(false);
  const [buscarCliente, setBuscarCliente] = useState("");
  const [notas, setNotas] = useState(base ? (reemplaza ? `Corrige la venta #${base.id}` : base.notas ?? "") : "");
  const [estado, setEstado] = useState("entregada");
  const [pedidoId, setPedidoId] = useState<number | null>(pedidoWeb);
  const [recibido, setRecibido] = useState("");
  const [error, setError] = useState("");
  const [ventaId, setVentaId] = useState<number | null>(null);

  const total = lineas.reduce((s, l) => s + l.cantidad * l.precio_unitario, 0);
  const unidades = lineas.reduce((s, l) => s + l.cantidad, 0);
  const vuelto = Number(recibido) - total;
  const sinStock = (base?.venta_items ?? []).filter((l) => stockDe(l.producto_id) <= 0).length;

  const sugeridos = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    if (!q) return [];
    return productos.filter((p) => p.stock > 0 && (p.nombre.toLowerCase().includes(q) || p.codigo_barra === buscar.trim())).slice(0, 8);
  }, [buscar, productos]);
  const clienteSel = clientes.find((c) => c.id === clienteId);
  const qc = buscarCliente.trim().toLowerCase();
  const clientesSugeridos = qc ? clientes.filter((c) => `${c.nombre} ${c.documento ?? ""} ${c.telefono ?? ""}`.toLowerCase().includes(qc)).slice(0, 6) : [];

  const agregar = (p: P) => {
    setLineas((ls) => {
      const i = ls.findIndex((l) => l.producto_id === p.id);
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, cantidad: Math.min(p.stock, l.cantidad + 1) } : l));
      return [...ls, { producto_id: p.id, cantidad: 1, precio_unitario: Number(p.precio_venta) }];
    });
    setBuscar("");
  };
  const editar = (i: number, c: Partial<Linea>) => setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, ...c } : l)));
  const alEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const exacto = productos.find((p) => p.codigo_barra && p.codigo_barra === buscar.trim() && p.stock > 0);
    if (exacto) agregar(exacto); else if (sugeridos[0]) agregar(sugeridos[0]);
  };

  const guardar = () => {
    setError("");
    if (lineas.length === 0) return setError("Agrega al menos un producto.");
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
        reemplaza_venta_id: reemplaza && base ? base.id : null,
        pedido_web_id: pedidoId,
      });
      if (r.error) return setError(r.error);
      setVentaId(r.id ?? null);
      setPedidoId(null);
      router.refresh();
    });
  };

  const reiniciar = () => {
    setVentaId(null); setLineas([]); setCliente(""); setTelefono(""); setNotas(""); setClienteId(null);
    setDocumento(""); setGuardarCliente(false); setRecibido(""); router.replace("/admin/ventas/nueva");
  };

  if (ventaId) {
    return (
      <div className="tarjeta mx-auto mt-6 max-w-md space-y-4 p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-600">✓</div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Venta #{ventaId} registrada</h1>
          <p className="text-sm text-slate-500">{soles(total)} · {unidades} unidad(es) · stock actualizado</p>
        </div>
        <a href={`/admin/ticket/${ventaId}`} className="btn-primario w-full">Ver / imprimir ticket</a>
        <button className="btn-azul w-full" onClick={reiniciar}>+ Nueva venta</button>
        <Link href="/admin/ventas" className="block text-sm text-slate-500 hover:underline">Ir al listado de ventas</Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Nueva venta</h1>
          <p className="text-sm text-slate-500">Busca o escanea los productos, completa los datos y registra.</p>
        </div>
      </div>
      {base && (
        <Aviso tono={reemplaza ? "ambar" : "info"}>
          {pedidoWeb ? <>Productos cargados desde el <b>pedido web W-{base.id}</b>. Al registrar, el pedido queda como vendido.</> : reemplaza ? <>Estás <b>volviendo a registrar la venta #{base.id}</b> (anulada). Corrige lo necesario y guarda.</> : <>Productos cargados desde la venta #{base.id}.</>}
          {sinStock > 0 && <> {sinStock} producto(s) no se cargaron porque ya no tienen stock.</>}
        </Aviso>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        {/* Productos */}
        <section className="space-y-3">
          <div className="relative">
            <input className="input h-12 pl-10 text-base" placeholder="Buscar producto o escanear código de barras…" value={buscar}
              onChange={(e) => setBuscar(e.target.value)} onKeyDown={alEnter} autoFocus />
            <span className="pointer-events-none absolute left-3.5 top-3.5 text-slate-400">⌕</span>
            {sugeridos.length > 0 && (
              <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
                {sugeridos.map((p) => (
                  <li key={p.id}>
                    <button className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50" onClick={() => agregar(p)}>
                      <span className="h-9 w-9 shrink-0 overflow-hidden rounded bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {p.imagen_url && <img src={p.imagen_url} alt="" className="h-full w-full object-cover" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-900">{p.nombre}</span>
                        <span className="text-xs text-slate-500">{p.categorias?.nombre ?? ""} {p.codigo_barra && `· ${p.codigo_barra}`}</span>
                      </span>
                      <span className="text-right text-sm"><b>{soles(p.precio_venta)}</b><span className="block text-xs text-slate-500">Stock {p.stock}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <table className="tabla">
              <thead><tr><th>Producto</th><th className="w-24 text-center">Cant.</th><th className="w-28 text-right">P. unit.</th><th className="w-28 text-right">Subtotal</th><th className="w-10" /></tr></thead>
              <tbody>
                {lineas.length === 0 && <tr><td colSpan={5} className="!py-12 text-center !text-slate-400">El detalle está vacío. Busca un producto arriba.</td></tr>}
                {lineas.map((l, i) => {
                  const p = productos.find((x) => x.id === l.producto_id);
                  return (
                    <tr key={l.producto_id}>
                      <td className="!whitespace-normal"><span className="font-medium text-slate-900">{p?.nombre ?? `Producto ${l.producto_id}`}</span><span className="block text-xs text-slate-400">Stock disponible: {p?.stock ?? 0}</span></td>
                      <td>
                        <div className="flex items-center justify-center gap-1">
                          <button className="h-7 w-7 rounded border border-slate-300" onClick={() => editar(i, { cantidad: Math.max(1, l.cantidad - 1) })}>−</button>
                          <input type="number" min={1} max={p?.stock} value={l.cantidad} onChange={(e) => editar(i, { cantidad: Math.max(1, Math.min(p?.stock ?? 1, Number(e.target.value))) })} className="w-10 text-center text-sm outline-none" aria-label="Cantidad" />
                          <button className="h-7 w-7 rounded border border-slate-300 disabled:opacity-30" disabled={l.cantidad >= (p?.stock ?? 0)} onClick={() => editar(i, { cantidad: l.cantidad + 1 })}>+</button>
                        </div>
                      </td>
                      <td className="text-right"><input type="number" step="0.5" min={0} value={l.precio_unitario} onChange={(e) => editar(i, { precio_unitario: Number(e.target.value) })} className="input w-24 px-2 py-1 text-right" aria-label="Precio" /></td>
                      <td className="text-right font-semibold text-slate-900">{soles(l.cantidad * l.precio_unitario)}</td>
                      <td><button className="text-slate-400 hover:text-red-600" onClick={() => setLineas((ls) => ls.filter((_, j) => j !== i))} aria-label="Quitar">✕</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Datos de la venta */}
        <aside className="space-y-3">
          <div className="tarjeta space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Cliente</p>
            {clienteSel ? (
              <div className="flex items-center justify-between rounded-md border border-marca/40 bg-marca/5 px-3 py-2 text-sm">
                <span><b>{clienteSel.nombre}</b><span className="block text-xs text-slate-500">{[clienteSel.documento, clienteSel.telefono].filter(Boolean).join(" · ")}</span></span>
                <button className="text-xs text-slate-500 underline" onClick={() => { setClienteId(null); setCliente(""); setTelefono(""); }}>Cambiar</button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <input className="input" placeholder="Buscar cliente (nombre, DNI, celular)" value={buscarCliente} onChange={(e) => setBuscarCliente(e.target.value)} />
                  {clientesSugeridos.length > 0 && (
                    <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border bg-white shadow-xl">
                      {clientesSugeridos.map((c) => (
                        <li key={c.id}><button className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => { setClienteId(c.id); setCliente(c.nombre); setTelefono(c.telefono ?? ""); setBuscarCliente(""); }}>
                          {c.nombre} <span className="text-xs text-slate-500">{c.documento ?? ""} {c.telefono ?? ""}</span></button></li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input className="input" placeholder="Nombre" value={cliente} onChange={(e) => setCliente(e.target.value)} />
                  <input className="input" placeholder="Celular" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
                </div>
                {cliente.trim() && (
                  <label className="flex items-center gap-2 text-xs text-slate-600">
                    <input type="checkbox" checked={guardarCliente} onChange={(e) => setGuardarCliente(e.target.checked)} /> Guardar en clientes
                    {guardarCliente && <input className="input ml-1 py-1 text-xs" placeholder="DNI/RUC" value={documento} onChange={(e) => setDocumento(e.target.value)} />}
                  </label>
                )}
              </>
            )}
          </div>

          <div className="tarjeta space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Venta</p>
            <div className="grid grid-cols-2 gap-2">
              <label><span className="etiqueta">Canal</span>
                <select className="input capitalize" value={canal} onChange={(e) => setCanal(e.target.value)}>{CANALES.map((o) => <option key={o} value={o}>{o}</option>)}</select></label>
              <label><span className="etiqueta">Sede / punto</span>
                <select className="input" value={punto} onChange={(e) => setPunto(e.target.value)}><option value="">—</option>{puntos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
            </div>
            <div>
              <span className="etiqueta">Método de pago</span>
              <div className="grid grid-cols-3 gap-1.5">
                {METODOS_PAGO.map((m) => (
                  <button key={m} onClick={() => setPago(m)} className={`rounded-md border px-2 py-2 text-xs font-semibold capitalize ${pago === m ? "border-navy bg-navy text-white" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}>{m}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold">
              {[["entregada", "Entregada ahora"], ["pendiente", "Por entregar"]].map(([v, t]) => (
                <button key={v} onClick={() => setEstado(v)} className={`rounded-md border px-2 py-2 ${estado === v ? "border-marca bg-marca/10 text-marca" : "border-slate-300 text-slate-700"}`}>{t}</button>
              ))}
            </div>
            <input className="input" placeholder="Notas (opcional)" value={notas} onChange={(e) => setNotas(e.target.value)} />
          </div>

          <div className="rounded-lg bg-navy p-4 text-white">
            <div className="flex justify-between text-sm text-white/70"><span>Unidades</span><span>{unidades}</span></div>
            <div className="mt-1 flex items-end justify-between"><span className="text-sm text-white/70">Total a cobrar</span><span className="text-3xl font-bold">{soles(total)}</span></div>
            {pago === "efectivo" && (
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-sm">
                <input type="number" min={0} step="0.5" value={recibido} onChange={(e) => setRecibido(e.target.value)} placeholder="Recibido S/" className="rounded-md border border-white/20 bg-white/10 px-3 py-2 text-white placeholder:text-white/40 outline-none" />
                <span className="flex items-center justify-end">Vuelto: <b className="ml-1">{recibido ? soles(Math.max(0, vuelto)) : "—"}</b></span>
              </div>
            )}
            {error && <p className="mt-3 rounded bg-red-500/20 px-3 py-2 text-sm text-red-100">{error}</p>}
            <button className="mt-3 w-full rounded-md bg-marca py-3 text-base font-bold text-white transition hover:bg-marca-oscuro disabled:opacity-50" onClick={guardar} disabled={pendiente || lineas.length === 0}>
              {pendiente ? "Registrando…" : "Registrar venta"}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
