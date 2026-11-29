import { Campo, Encabezado, Estado, Filtros, FilaVacia, Kpi, TablaContenedor } from "@/components/admin/ui";
import { soles } from "@/lib/config";
import { fechaCorta, finDia, hoyLima, inicioDia, inicioMes } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";

type Turno = { id: number; usuario: string; apertura: string; cierre: string | null; monto_inicial: number; monto_sistema: number | null; monto_real: number | null; diferencia: number | null; estado: string };
type Resumen = { ventas_efectivo: number; ventas_otros: number; ingresos: number; egresos: number; esperado: number };

export default async function AdministracionCajas({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string; usuario?: string; estado?: string }> }) {
  const f = await searchParams;
  const hoy = hoyLima();
  const desde = f.desde || inicioMes(hoy);
  const hasta = f.hasta || hoy;
  const supabase = await crearClienteServidor();
  let q = supabase.from("turnos_caja").select("*").gte("apertura", inicioDia(desde)).lt("apertura", finDia(hasta)).order("apertura", { ascending: false });
  if (f.usuario) q = q.eq("usuario", f.usuario);
  if (f.estado) q = q.eq("estado", f.estado);
  const [{ data }, { data: perfiles }] = await Promise.all([q, supabase.from("perfiles").select("id, nombre").order("nombre")]);
  const turnos = (data ?? []) as Turno[];
  const nombre = (id: string) => (perfiles ?? []).find((p) => p.id === id)?.nombre ?? "—";

  const resumenes = new Map<number, Resumen>();
  await Promise.all(turnos.map(async (t) => {
    const { data: r } = await supabase.rpc("resumen_turno", { p_turno_id: t.id }).single();
    if (r) resumenes.set(t.id, r as Resumen);
  }));

  const cerrados = turnos.filter((t) => t.estado === "cerrado");
  const abiertos = turnos.filter((t) => t.estado === "abierto");
  const faltantes = cerrados.filter((t) => (t.diferencia ?? 0) < 0);

  return (
    <div>
      <Encabezado titulo="Administración de cajas" descripcion="Turnos de caja de todo el equipo: abiertos, cerrados y diferencias." />
      <Filtros limpiar="/admin/caja/administracion">
        <Campo label="Desde"><input type="date" name="desde" defaultValue={desde} className="input" /></Campo>
        <Campo label="Hasta"><input type="date" name="hasta" defaultValue={hasta} className="input" /></Campo>
        <Campo label="Usuario"><select name="usuario" defaultValue={f.usuario ?? ""} className="input"><option value="">Todos</option>{(perfiles ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></Campo>
        <Campo label="Estado"><select name="estado" defaultValue={f.estado ?? ""} className="input"><option value="">Todos</option><option value="abierto">Abierto</option><option value="cerrado">Cerrado</option></select></Campo>
      </Filtros>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Cajas abiertas ahora" valor={String(abiertos.length)} tono={abiertos.length ? "verde" : "normal"} />
        <Kpi titulo="Turnos cerrados" valor={String(cerrados.length)} />
        <Kpi titulo="Efectivo vendido" valor={soles([...resumenes.values()].reduce((s, r) => s + Number(r.ventas_efectivo), 0))} />
        <Kpi titulo="Diferencia acumulada" valor={soles(cerrados.reduce((s, t) => s + Number(t.diferencia ?? 0), 0))} nota={`${faltantes.length} cierre(s) con faltante`} tono={faltantes.length ? "rojo" : "normal"} />
      </div>
      <TablaContenedor>
        <table className="tabla">
          <thead><tr><th>Turno</th><th>Usuario</th><th>Apertura</th><th>Cierre</th><th className="text-right">Inicial</th><th className="text-right">Efectivo</th><th className="text-right">Yape/Plin/otros</th><th className="text-right">Ingr. − Egr.</th><th className="text-right">Esperado</th><th className="text-right">Contado</th><th className="text-right">Diferencia</th><th>Estado</th></tr></thead>
          <tbody>
            {turnos.length === 0 && <FilaVacia columnas={12} />}
            {turnos.map((t) => {
              const r = resumenes.get(t.id);
              const dif = Number(t.diferencia ?? 0);
              return (
                <tr key={t.id}>
                  <td className="font-semibold">#{t.id}</td><td>{nombre(t.usuario)}</td><td>{fechaCorta(t.apertura)}</td><td>{t.cierre ? fechaCorta(t.cierre) : "—"}</td>
                  <td className="text-right">{soles(t.monto_inicial)}</td>
                  <td className="text-right">{soles(r?.ventas_efectivo ?? 0)}</td>
                  <td className="text-right">{soles(r?.ventas_otros ?? 0)}</td>
                  <td className="text-right">{soles(Number(r?.ingresos ?? 0) - Number(r?.egresos ?? 0))}</td>
                  <td className="text-right font-semibold">{soles(t.monto_sistema ?? r?.esperado ?? 0)}</td>
                  <td className="text-right">{t.monto_real !== null ? soles(t.monto_real) : "—"}</td>
                  <td className={`text-right font-semibold ${dif < 0 ? "text-red-600" : dif > 0 ? "text-emerald-600" : ""}`}>{t.estado === "cerrado" ? soles(dif) : "—"}</td>
                  <td><Estado valor={t.estado} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
