import Link from "next/link";
import { anularVenta, rechazarCorreccion } from "../../../actions";
import { Aviso, Encabezado, Estado, FilaVacia, TablaContenedor } from "@/components/admin/ui";
import { soles } from "@/lib/config";
import { fechaCorta } from "@/lib/fechas";
import { puede, PUEDE } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { VentaFila } from "@/lib/ventas";

export default async function Correcciones() {
  const perfil = await obtenerPerfil();
  const admin = puede(perfil.rol, PUEDE.anularVentas);
  const supabase = await crearClienteServidor();

  let pendientesQ = supabase.from("v_ventas_detalle").select("*").not("solicitud_correccion", "is", null).neq("estado", "anulada").order("fecha", { ascending: false });
  let anuladasQ = supabase.from("v_ventas_detalle").select("*").eq("estado", "anulada").order("fecha", { ascending: false }).limit(50);
  if (!admin) { pendientesQ = pendientesQ.eq("vendedor", perfil.id); anuladasQ = anuladasQ.eq("vendedor", perfil.id); }
  const [{ data: p }, { data: a }, { data: reemplazos }] = await Promise.all([
    pendientesQ, anuladasQ, supabase.from("ventas").select("reemplaza_venta_id").not("reemplaza_venta_id", "is", null),
  ]);
  const pendientes = (p ?? []) as VentaFila[];
  const yaReemplazadas = new Set((reemplazos ?? []).map((r) => r.reemplaza_venta_id));
  const anuladas = ((a ?? []) as VentaFila[]);

  return (
    <div>
      <Encabezado titulo="Corrección de ventas" descripcion="Ventas registradas con error: el vendedor reporta, el administrador anula y la venta se vuelve a registrar." />
      <Aviso>
        <b>¿Cómo funciona?</b> 1) En el listado, el vendedor toca <i>Reportar error</i> y explica qué está mal. 2) El administrador la revisa aquí y la <i>anula</i> (el stock regresa).
        3) El vendedor toca <i>Volver a registrar</i>: se abre una venta nueva con los mismos productos para corregirla.
      </Aviso>

      <h2 className="mb-2 text-sm font-semibold text-slate-900">Pendientes de revisión ({pendientes.length})</h2>
      <TablaContenedor>
        <table className="tabla">
          <thead><tr><th>N°</th><th>Fecha</th><th>Vendedor</th><th>Cliente</th><th className="text-right">Total</th><th>Motivo reportado</th>{admin && <th>Decisión</th>}</tr></thead>
          <tbody>
            {pendientes.length === 0 && <FilaVacia columnas={admin ? 7 : 6} texto="No hay ventas por corregir." />}
            {pendientes.map((v) => (
              <tr key={v.id}>
                <td className="font-semibold">#{v.id}</td><td>{fechaCorta(v.fecha)}</td><td>{v.vendedor_nombre}</td><td>{v.cliente_nombre ?? "—"}</td>
                <td className="text-right font-semibold">{soles(v.total)}</td>
                <td className="max-w-xs whitespace-normal text-red-700">{v.solicitud_correccion}</td>
                {admin && (
                  <td>
                    <div className="flex gap-2">
                      <form action={anularVenta}><input type="hidden" name="id" value={v.id} /><input type="hidden" name="motivo" value={v.solicitud_correccion ?? ""} /><button className="btn-peligro">Aprobar y anular</button></form>
                      <form action={rechazarCorreccion}><input type="hidden" name="id" value={v.id} /><button className="btn-secundario px-3 py-1.5 text-xs">Rechazar</button></form>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </TablaContenedor>

      <h2 className="mb-2 mt-6 text-sm font-semibold text-slate-900">Ventas anuladas</h2>
      <TablaContenedor>
        <table className="tabla">
          <thead><tr><th>N°</th><th>Fecha</th><th>Vendedor</th><th className="text-right">Total</th><th>Motivo</th><th>Estado</th><th>Acción</th></tr></thead>
          <tbody>
            {anuladas.length === 0 && <FilaVacia columnas={7} texto="No hay ventas anuladas." />}
            {anuladas.map((v) => (
              <tr key={v.id}>
                <td className="font-semibold">#{v.id}</td><td>{fechaCorta(v.fecha)}</td><td>{v.vendedor_nombre}</td>
                <td className="text-right">{soles(v.total)}</td>
                <td className="max-w-xs whitespace-normal">{v.motivo_anulacion ?? "—"}</td>
                <td>{yaReemplazadas.has(v.id) ? <Estado valor="ok" texto="Re-registrada" /> : <Estado valor="anulada" />}</td>
                <td>{!yaReemplazadas.has(v.id) && <Link href={`/admin/ventas/nueva?desde_venta=${v.id}&reemplaza=1`} className="btn-azul px-3 py-1.5 text-xs">Volver a registrar</Link>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
