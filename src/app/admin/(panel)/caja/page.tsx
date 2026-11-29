import { Encabezado } from "@/components/admin/ui";
import { abrirTurno, cerrarTurno, movimientoCaja } from "../../acciones-gestion";
import { soles } from "@/lib/config";
import { fechaCorta } from "@/lib/fechas";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

type Turno = {
  id: number; usuario: string; apertura: string; cierre: string | null; monto_inicial: number;
  monto_sistema: number | null; monto_real: number | null; diferencia: number | null; estado: string;
};
type Resumen = { monto_inicial: number; ventas_efectivo: number; ventas_otros: number; ingresos: number; egresos: number; esperado: number };

export default async function Caja() {
  const perfil = await obtenerPerfil();
  const supabase = await crearClienteServidor();
  const { data: abiertoData } = await supabase.from("turnos_caja").select("*").eq("usuario", perfil.id).eq("estado", "abierto").maybeSingle();
  const abierto = abiertoData as Turno | null;

  const [{ data: historial }, resumen, movs, { data: perfiles }] = await Promise.all([
    supabase.from("turnos_caja").select("*").eq("usuario", perfil.id).eq("estado", "cerrado").order("cierre", { ascending: false }).limit(20),
    abierto ? supabase.rpc("resumen_turno", { p_turno_id: abierto.id }).single() : Promise.resolve({ data: null }),
    abierto ? supabase.from("movimientos_caja").select("*").eq("turno_id", abierto.id).order("fecha", { ascending: false }) : Promise.resolve({ data: [] }),
    supabase.from("perfiles").select("id, nombre"),
  ]);
  const nombreDe = (id: string) => (perfiles ?? []).find((p) => p.id === id)?.nombre ?? "";
  const r = resumen.data as Resumen | null;

  return (
    <div className="space-y-5">
      <Encabezado titulo="Mi caja" descripcion="Controla el efectivo de tu turno: apertura, movimientos y cierre." />

      {!abierto ? (
        <form action={abrirTurno} className="tarjeta max-w-md space-y-3">
          <p className="font-semibold">Abrir caja</p>
          <p className="text-sm text-slate-500">¿Con cuánto efectivo empiezas? (sencillo para dar vuelto)</p>
          <input name="monto_inicial" type="number" step="0.1" min="0" className="input" placeholder="S/ 0.00" defaultValue={0} />
          <button className="btn-primario w-full">Abrir caja</button>
        </form>
      ) : (
        <>
          <div className="tarjeta space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-semibold">Caja abierta desde {fechaCorta(abierto.apertura)}</p>
              <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">abierta</span>
            </div>
            {r && (
              <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                <Dato t="Monto inicial" v={r.monto_inicial} />
                <Dato t="Ventas en efectivo" v={r.ventas_efectivo} />
                <Dato t="Ventas Yape/Plin/otros" v={r.ventas_otros} nota="no entran a la caja" />
                <Dato t="Otros ingresos" v={r.ingresos} />
                <Dato t="Egresos" v={-r.egresos} />
                <Dato t="Debe haber en caja" v={r.esperado} fuerte />
              </dl>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <form action={movimientoCaja} className="tarjeta space-y-3">
              <p className="font-semibold">Registrar ingreso o egreso</p>
              <input type="hidden" name="turno_id" value={abierto.id} />
              <select name="tipo" className="input">
                <option value="egreso">Egreso (sale dinero: pasaje, almuerzo…)</option>
                <option value="ingreso">Ingreso (entra dinero que no es venta)</option>
              </select>
              <input name="monto" type="number" step="0.1" min="0.1" className="input" placeholder="Monto S/" required />
              <input name="descripcion" className="input" placeholder="Detalle" required />
              <button className="btn-secundario w-full">Registrar</button>
            </form>

            <form action={cerrarTurno} className="tarjeta space-y-3">
              <p className="font-semibold">Cerrar caja</p>
              <input type="hidden" name="turno_id" value={abierto.id} />
              <p className="text-sm text-slate-500">Cuenta el efectivo y escribe cuánto hay. El sistema calcula si sobra o falta.</p>
              <input name="monto_real" type="number" step="0.1" min="0" className="input" placeholder={`Esperado: ${soles(r?.esperado ?? 0)}`} required />
              <button className="btn-primario w-full">Cerrar caja</button>
            </form>
          </div>

          {(movs.data ?? []).length > 0 && (
            <section className="tarjeta">
              <p className="mb-2 font-semibold">Movimientos de este turno</p>
              <ul className="divide-y text-sm">
                {(movs.data as { id: number; fecha: string; tipo: string; monto: number; descripcion: string }[]).map((m) => (
                  <li key={m.id} className="flex justify-between py-1.5">
                    <span>{fechaCorta(m.fecha)} · {m.descripcion}</span>
                    <span className={m.tipo === "ingreso" ? "text-green-700" : "text-red-600"}>{m.tipo === "ingreso" ? "+" : "−"}{soles(m.monto)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-900">Mis cierres anteriores</h2>
        {(historial ?? []).length === 0 && <p className="text-sm text-slate-500">Aún no hay cierres.</p>}
        <div className="space-y-2">
          {((historial ?? []) as Turno[]).map((t) => (
            <div key={t.id} className="tarjeta flex flex-wrap justify-between gap-2 p-3 text-sm">
              <span>
                <b>{fechaCorta(t.apertura)} → {t.cierre && fechaCorta(t.cierre)}</b>
                <span className="block text-xs text-slate-500">{nombreDe(t.usuario)} · esperado {soles(t.monto_sistema ?? 0)} · contado {soles(t.monto_real ?? 0)}</span>
              </span>
              <span className={`font-semibold ${(t.diferencia ?? 0) < 0 ? "text-red-600" : (t.diferencia ?? 0) > 0 ? "text-green-700" : "text-slate-600"}`}>
                {(t.diferencia ?? 0) === 0 ? "Cuadra ✓" : `${(t.diferencia ?? 0) > 0 ? "Sobra" : "Falta"} ${soles(Math.abs(t.diferencia ?? 0))}`}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Dato({ t, v, nota, fuerte }: { t: string; v: number; nota?: string; fuerte?: boolean }) {
  return (
    <div className={`rounded-md p-3 ${fuerte ? "bg-navy text-white" : "bg-slate-50"}`}>
      <dt className={`text-xs ${fuerte ? "text-white/80" : "text-slate-500"}`}>{t}</dt>
      <dd className="font-bold">{soles(v)}</dd>
      {nota && <dd className="text-[11px] text-slate-400">{nota}</dd>}
    </div>
  );
}
