import Link from "next/link";
import { anularVenta, marcarEntregada, solicitarCorreccion } from "../../actions";
import BotonesExportar from "@/components/BotonesExportar";
import { Campo, Encabezado, Estado, Filtros, FilaVacia, Kpi, TablaContenedor } from "@/components/admin/ui";
import { CANALES, METODOS_PAGO, soles } from "@/lib/config";
import { fechaCorta, finDia, hoyLima, inicioDia, inicioMes } from "@/lib/fechas";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { VentaFila } from "@/lib/ventas";

type Filtro = { desde?: string; hasta?: string; sede?: string; vendedor?: string; estado?: string; pago?: string; canal?: string; q?: string };


export default async function ListadoVentas({ searchParams }: { searchParams: Promise<Filtro> }) {
  const f = await searchParams;
  const perfil = await obtenerPerfil();
  const admin = puede(perfil.rol, PUEDE.verTodasLasVentas);
  const hoy = hoyLima();
  const desde = f.desde || inicioMes(hoy);
  const hasta = f.hasta || hoy;
  const supabase = await crearClienteServidor();

  let q = supabase.from("v_ventas_detalle").select("*").gte("fecha", inicioDia(desde)).lt("fecha", finDia(hasta)).order("fecha", { ascending: false }).limit(500);
  if (!admin) q = q.eq("vendedor", perfil.id);
  else if (f.vendedor) q = q.eq("vendedor", f.vendedor);
  if (f.sede) q = q.eq("punto_entrega_id", Number(f.sede));
  if (f.estado) q = q.eq("estado", f.estado);
  if (f.pago) q = q.eq("metodo_pago", f.pago);
  if (f.canal) q = q.eq("canal", f.canal);
  if (f.q) {
    const t = f.q.replace(/[%,()#]/g, "").trim();
    q = /^\d+$/.test(t) ? q.or(`id.eq.${t},cliente_telefono.ilike.%${t}%`) : q.ilike("cliente_nombre", `%${t}%`);
  }

  const [{ data }, { data: sedes }, { data: vendedores }] = await Promise.all([
    q,
    supabase.from("puntos_entrega").select("id, nombre").order("nombre"),
    admin ? supabase.from("perfiles").select("id, nombre").order("nombre") : Promise.resolve({ data: [] as { id: string; nombre: string | null }[] }),
  ]);
  const ventas = (data ?? []) as VentaFila[];
  const validas = ventas.filter((v) => v.estado !== "anulada");
  const total = validas.reduce((s, v) => s + Number(v.total), 0);
  const ganancia = validas.reduce((s, v) => s + Number(v.ganancia), 0);

  return (
    <div>
      <Encabezado titulo="Listado de ventas" descripcion={admin ? "Todas las ventas del negocio" : "Tus ventas registradas"}>
        <Link href="/admin/ventas/nueva" className="btn-azul">+ Nueva venta</Link>
      </Encabezado>

      <Filtros limpiar="/admin/ventas">
        <Campo label="Desde"><input type="date" name="desde" defaultValue={desde} className="input" /></Campo>
        <Campo label="Hasta"><input type="date" name="hasta" defaultValue={hasta} className="input" /></Campo>
        <Campo label="Sede / punto">
          <select name="sede" defaultValue={f.sede ?? ""} className="input"><option value="">Todas</option>
            {(sedes ?? []).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
        </Campo>
        {admin && (
          <Campo label="Vendedor">
            <select name="vendedor" defaultValue={f.vendedor ?? ""} className="input"><option value="">Todos</option>
              {(vendedores ?? []).map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select>
          </Campo>
        )}
        <Campo label="Estado">
          <select name="estado" defaultValue={f.estado ?? ""} className="input"><option value="">Todos</option>
            <option value="entregada">Entregada</option><option value="pendiente">Pendiente</option><option value="anulada">Anulada</option></select>
        </Campo>
        <Campo label="Pago">
          <select name="pago" defaultValue={f.pago ?? ""} className="input capitalize"><option value="">Todos</option>
            {METODOS_PAGO.map((m) => <option key={m} value={m}>{m}</option>)}</select>
        </Campo>
        <Campo label="Canal">
          <select name="canal" defaultValue={f.canal ?? ""} className="input capitalize"><option value="">Todos</option>
            {CANALES.map((m) => <option key={m} value={m}>{m}</option>)}</select>
        </Campo>
        <Campo label="Buscar"><input name="q" defaultValue={f.q} className="input" placeholder="N°, cliente o celular" /></Campo>
      </Filtros>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Total vendido" valor={soles(total)} nota={`${validas.length} ventas válidas`} />
        <Kpi titulo="Ticket promedio" valor={soles(validas.length ? total / validas.length : 0)} />
        {admin ? <Kpi titulo="Utilidad bruta" valor={soles(ganancia)} tono="verde" /> : <Kpi titulo="Pendientes de entrega" valor={String(validas.filter((v) => v.estado === "pendiente").length)} />}
        <Kpi titulo="Anuladas" valor={String(ventas.length - validas.length)} tono={ventas.length - validas.length ? "rojo" : "normal"} />
      </div>

      <TablaContenedor pie={<div className="flex flex-wrap items-center justify-between gap-2"><span>{ventas.length} registro(s) del {desde} al {hasta}</span>
        <BotonesExportar nombre={`ventas_${desde}_${hasta}`} hoja="Ventas"
          columnas={[{ titulo: "N°", clave: "id", ancho: 8 }, { titulo: "Fecha", clave: "fecha", ancho: 20 }, { titulo: "Cliente", clave: "cliente", ancho: 24 }, { titulo: "Sede", clave: "sede", ancho: 22 },
            { titulo: "Vendedor", clave: "vendedor" }, { titulo: "Canal", clave: "canal" }, { titulo: "Pago", clave: "pago" }, { titulo: "Estado", clave: "estado" }, { titulo: "Total", clave: "total", formato: "soles" }]}
          filas={ventas.map((v) => ({ id: v.id, fecha: fechaCorta(v.fecha), cliente: v.cliente_nombre, sede: v.punto_entrega, vendedor: v.vendedor_nombre, canal: v.canal, pago: v.metodo_pago, estado: v.estado, total: Number(v.total) }))} />
      </div>}>
        <table className="tabla">
          <thead><tr><th>N°</th><th>Fecha</th><th>Cliente</th><th>Sede</th>{admin && <th>Vendedor</th>}<th>Canal / Pago</th><th className="text-right">Und.</th><th className="text-right">Total</th><th>Estado</th><th className="no-print">Acciones</th></tr></thead>
          <tbody>
            {ventas.length === 0 && <FilaVacia columnas={admin ? 10 : 9} />}
            {ventas.map((v) => (
              <tr key={v.id} className={v.estado === "anulada" ? "opacity-60" : ""}>
                <td className="font-semibold text-slate-900">#{v.id}{v.reemplaza_venta_id && <span className="block text-[10px] font-normal text-slate-400">reemplaza #{v.reemplaza_venta_id}</span>}</td>
                <td>{fechaCorta(v.fecha)}</td>
                <td>{v.cliente_nombre ?? <span className="text-slate-400">Público general</span>}</td>
                <td>{v.punto_entrega ?? "—"}</td>
                {admin && <td>{v.vendedor_nombre ?? "—"}</td>}
                <td className="capitalize">{v.canal} · {v.metodo_pago}</td>
                <td className="text-right">{v.unidades}</td>
                <td className="text-right font-semibold text-slate-900">{soles(v.total)}</td>
                <td>
                  <Estado valor={v.estado} />
                  {v.solicitud_correccion && v.estado !== "anulada" && <span className="ml-1"><Estado valor="corregir" texto="Por corregir" /></span>}
                  {v.motivo_anulacion && <span className="block max-w-48 truncate text-[10px] text-slate-400" title={v.motivo_anulacion}>{v.motivo_anulacion}</span>}
                </td>
                <td className="no-print">
                  <div className="flex items-center gap-2">
                    <Link href={`/admin/ticket/${v.id}`} className="text-xs font-semibold text-marca hover:underline">Ticket</Link>
                    <Link href={`/admin/ventas/nueva?desde_venta=${v.id}`} className="text-xs font-semibold text-slate-600 hover:underline" title="Cargar los mismos productos en una venta nueva">Duplicar</Link>
                    {v.estado === "pendiente" && (
                      <form action={marcarEntregada}><input type="hidden" name="id" value={v.id} /><button className="text-xs font-semibold text-emerald-700 hover:underline">Entregada</button></form>
                    )}
                    {v.estado !== "anulada" && !v.solicitud_correccion && !puede(perfil.rol, PUEDE.anularVentas) && (
                      <details className="relative">
                        <summary className="cursor-pointer list-none text-xs font-semibold text-red-600 hover:underline">Reportar error</summary>
                        <form action={solicitarCorreccion} className="absolute right-0 z-10 mt-1 w-64 space-y-2 rounded-lg border bg-white p-3 shadow-xl">
                          <input type="hidden" name="id" value={v.id} />
                          <textarea name="motivo" required rows={2} className="input" placeholder="¿Qué está mal? Ej: cobré S/ 40 y era S/ 45" />
                          <button className="btn-primario w-full py-1.5 text-xs">Enviar al administrador</button>
                        </form>
                      </details>
                    )}
                    {v.estado !== "anulada" && puede(perfil.rol, PUEDE.anularVentas) && (
                      <details className="relative">
                        <summary className="cursor-pointer list-none text-xs font-semibold text-red-600 hover:underline">Anular</summary>
                        <form action={anularVenta} className="absolute right-0 z-10 mt-1 w-64 space-y-2 rounded-lg border bg-white p-3 shadow-xl">
                          <input type="hidden" name="id" value={v.id} />
                          <input name="motivo" className="input" placeholder="Motivo" defaultValue={v.solicitud_correccion ?? ""} />
                          <p className="text-[11px] text-slate-500">El stock de los productos se devuelve.</p>
                          <button className="btn-peligro w-full">Confirmar anulación</button>
                        </form>
                      </details>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
