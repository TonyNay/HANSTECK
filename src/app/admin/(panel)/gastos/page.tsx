import { eliminarGasto, registrarGasto } from "../../actions";
import { CATEGORIAS_GASTO, soles } from "@/lib/config";
import { hoyLima, inicioMes } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function Gastos() {
  const supabase = await crearClienteServidor();
  const hoy = hoyLima();
  const { data } = await supabase.from("gastos").select("*").order("fecha", { ascending: false }).limit(100);
  const gastos = (data ?? []) as { id: number; fecha: string; categoria: string; descripcion: string | null; monto: number }[];
  const delMes = gastos.filter((g) => g.fecha >= inicioMes(hoy)).reduce((s, g) => s + Number(g.monto), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Gastos</h1>
        <p className="text-sm text-slate-500">Este mes: <b>{soles(delMes)}</b></p>
      </div>
      <form action={registrarGasto} className="tarjeta grid grid-cols-2 gap-3">
        <input name="monto" type="number" step="0.01" min="0.01" className="input" placeholder="Monto (S/)" required />
        <input name="fecha" type="date" className="input" defaultValue={hoy} />
        <select name="categoria" className="input capitalize">
          {CATEGORIAS_GASTO.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input name="descripcion" className="input" placeholder="Detalle (ej. anuncio FB 3 días)" />
        <button className="btn-primario col-span-2">Registrar gasto</button>
      </form>
      <div className="space-y-2">
        {gastos.map((g) => (
          <div key={g.id} className="tarjeta flex items-center justify-between gap-3 p-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-semibold capitalize">{g.categoria}</p>
              <p className="truncate text-xs text-slate-500">{g.fecha}{g.descripcion && ` · ${g.descripcion}`}</p>
            </div>
            <p className="font-semibold">{soles(g.monto)}</p>
            <form action={eliminarGasto}><input type="hidden" name="id" value={g.id} /><button className="text-xs text-red-500" aria-label="Eliminar">✕</button></form>
          </div>
        ))}
      </div>
    </div>
  );
}
