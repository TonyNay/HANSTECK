import { actualizarPerfil } from "../../acciones-gestion";
import { NOMBRE_ROL, type Rol } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

const QUE_PUEDE: Record<Rol, string> = {
  admin: "Todo: ganancias, gastos, reportes, anular ventas y gestionar usuarios.",
  vendedor: "Vender, ver ventas, manejar su caja, clientes y consultar productos (sin ver costos).",
  almacen: "Productos y stock, compras, proveedores y reporte de inventario.",
};

export default async function Usuarios() {
  const yo = await obtenerPerfil();
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("perfiles").select("*").order("creado_en");
  const perfiles = (data ?? []) as { id: string; nombre: string | null; email: string | null; rol: Rol; activo: boolean }[];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Usuarios y roles</h1>
      <div className="tarjeta space-y-1 text-sm text-slate-600">
        <p><b>Para agregar un usuario:</b> en Supabase ve a Authentication → Users → Add user → Create new user (marca <i>Auto Confirm User</i>). Aparecerá aquí <b>inactivo</b>: elige su rol, marca <i>Activo</i> y guarda. Los clientes que se registran en la tienda no aparecen aquí y no pueden entrar al sistema.</p>
        <ul className="list-disc pl-5 text-xs">
          {(Object.keys(QUE_PUEDE) as Rol[]).map((r) => <li key={r}><b>{NOMBRE_ROL[r]}:</b> {QUE_PUEDE[r]}</li>)}
        </ul>
      </div>
      <div className="space-y-2">
        {perfiles.map((p) => (
          <form key={p.id} action={actualizarPerfil} className={`tarjeta grid items-center gap-2 p-3 text-sm sm:grid-cols-[1fr_1fr_auto_auto] ${p.activo ? "" : "opacity-60"}`}>
            <input type="hidden" name="id" value={p.id} />
            <div>
              <input name="nombre" className="input" defaultValue={p.nombre ?? ""} placeholder="Nombre" aria-label="Nombre" />
              <p className="mt-1 text-xs text-slate-500">{p.email}{p.id === yo.id && " · (tú)"}</p>
            </div>
            <select name="rol" className="input" defaultValue={p.rol} aria-label="Rol">
              {(Object.keys(NOMBRE_ROL) as Rol[]).map((r) => <option key={r} value={r}>{NOMBRE_ROL[r]}</option>)}
            </select>
            <label className="flex items-center gap-2"><input type="checkbox" name="activo" defaultChecked={p.activo} /> Activo</label>
            <button className="btn-secundario">Guardar</button>
          </form>
        ))}
      </div>
    </div>
  );
}
