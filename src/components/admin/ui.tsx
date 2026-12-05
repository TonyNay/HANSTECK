import Link from "next/link";

export function Encabezado({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="border-l-[3px] border-marca pl-3">
        <h1 className="text-xl font-bold tracking-tight text-navy sm:text-2xl">{titulo}</h1>
        {descripcion && <p className="mt-0.5 text-sm text-slate-500">{descripcion}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Kpi({ titulo, valor, nota, tono = "normal" }: { titulo: string; valor: string; nota?: string; tono?: "normal" | "navy" | "verde" | "rojo" | "ambar" }) {
  const tonos = {
    normal: "bg-white border-slate-200",
    navy: "kpi-navy border-transparent text-white shadow-lg shadow-navy/20",
    verde: "bg-white border-slate-200 [&_.v]:text-emerald-600",
    rojo: "bg-white border-slate-200 [&_.v]:text-red-600",
    ambar: "bg-white border-slate-200 [&_.v]:text-amber-600",
  };
  return (
    <div className={`relative overflow-hidden rounded-xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md ${tonos[tono]}`}>
      <span className={`absolute inset-x-0 top-0 h-0.5 ${tono === "navy" ? "bg-gradient-to-r from-sky-300 to-marca" : tono === "verde" ? "bg-emerald-500" : tono === "rojo" ? "bg-red-500" : tono === "ambar" ? "bg-amber-500" : "bg-gradient-to-r from-marca to-sky-400"}`} />
      {tono === "navy" && <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-sky-400/20 blur-2xl" />}
      <p className={`text-[11px] font-semibold uppercase tracking-widest ${tono === "navy" ? "text-sky-200/80" : "text-slate-400"}`}>{titulo}</p>
      <p className="v mt-1.5 text-2xl font-bold tracking-tight">{valor}</p>
      {nota && <p className={`mt-1 text-xs ${tono === "navy" ? "text-white/60" : "text-slate-500"}`}>{nota}</p>}
    </div>
  );
}

const ESTADOS: Record<string, string> = {
  entregada: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  pendiente: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  anulada: "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
  nuevo: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
  confirmado: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  convertido: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  cancelado: "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
  solicitada: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  recibida: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  abierto: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  cerrado: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  activo: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  inactivo: "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
  corregir: "bg-red-50 text-red-700 ring-1 ring-red-200",
  agotado: "bg-red-50 text-red-700 ring-1 ring-red-200",
  bajo: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  ok: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
};

export function Estado({ valor, texto }: { valor: string; texto?: string }) {
  return <span className={`insignia ${ESTADOS[valor] ?? "bg-slate-100 text-slate-600"}`}>{texto ?? valor}</span>;
}

export function TablaContenedor({ children, pie }: { children: React.ReactNode; pie?: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
      <div className="overflow-x-auto">{children}</div>
      {pie && <div className="border-t border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">{pie}</div>}
    </div>
  );
}

export function FilaVacia({ columnas, texto = "No hay registros con estos filtros." }: { columnas: number; texto?: string }) {
  return <tr><td colSpan={columnas} className="!py-10 text-center !text-slate-400">{texto}</td></tr>;
}

/** Barra de filtros que envía por GET (los filtros quedan en la URL). */
export function Filtros({ children, limpiar }: { children: React.ReactNode; limpiar?: string }) {
  return (
    <form className="no-print mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3">
      {children}
      <div className="flex gap-2">
        <button className="btn-primario py-2">Filtrar</button>
        {limpiar && <Link href={limpiar} className="btn-secundario py-2">Limpiar</Link>}
      </div>
    </form>
  );
}

export function Campo({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="etiqueta">{label}</span>{children}</label>;
}

export function Aviso({ tono = "info", children }: { tono?: "info" | "ambar" | "rojo" | "verde"; children: React.ReactNode }) {
  const t = { info: "border-blue-200 bg-blue-50 text-blue-900", ambar: "border-amber-200 bg-amber-50 text-amber-900", rojo: "border-red-200 bg-red-50 text-red-800", verde: "border-emerald-200 bg-emerald-50 text-emerald-900" };
  return <div className={`mb-4 rounded-lg border px-4 py-3 text-sm ${t[tono]}`}>{children}</div>;
}
