import Link from "next/link";
import { redirect } from "next/navigation";
import { guardarMiCuenta, salirCuenta } from "../acciones";
import { soles, supabaseConfigurado } from "@/lib/config";
import { fechaCorta } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mi cuenta · HansTeck" };

type Pedido = { id: number; creado_en: string; total: number; estado: string; items: { producto_id: number; nombre: string; cantidad: number }[] };
const ESTADO: Record<string, [string, string]> = {
  nuevo: ["Recibido", "bg-blue-50 text-blue-700"],
  confirmado: ["Confirmado", "bg-amber-50 text-amber-700"],
  convertido: ["Entregado", "bg-emerald-50 text-emerald-700"],
  cancelado: ["Cancelado", "bg-slate-100 text-slate-500"],
};

export default async function MiCuenta() {
  if (!supabaseConfigurado) redirect("/cuenta/ingresar");
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/cuenta/ingresar");

  const [{ data: cuenta }, { data: equipo }, { data: ped }] = await Promise.all([
    supabase.from("cuentas_clientes").select("nombre, telefono, email").eq("id", user.id).maybeSingle(),
    supabase.from("perfiles").select("activo").eq("id", user.id).maybeSingle(),
    supabase.from("pedidos_web").select("id, creado_en, total, estado, items").eq("cuenta_id", user.id).order("creado_en", { ascending: false }).limit(50),
  ]);
  const pedidos = (ped ?? []) as Pedido[];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-marca">Mi cuenta</p>
          <h1 className="text-3xl font-black text-navy">Hola{cuenta?.nombre ? `, ${cuenta.nombre.split(" ")[0]}` : ""}</h1>
          <p className="text-sm text-slate-500">{user.email}</p>
        </div>
        <form action={salirCuenta}><button className="btn-secundario">Cerrar sesión</button></form>
      </div>

      {equipo && (
        <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          Esta cuenta es del equipo HansTeck. <Link href="/admin" className="font-semibold underline">Ir al sistema de gestión</Link>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <section>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Mis pedidos</h2>
          {pedidos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center">
              <p className="text-slate-500">Aún no tienes pedidos.</p>
              <Link href="/tienda" className="mt-3 inline-block rounded-md bg-navy px-5 py-2.5 text-sm font-semibold text-white">Ver productos</Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {pedidos.map((p) => {
                const [t, c] = ESTADO[p.estado] ?? [p.estado, "bg-slate-100"];
                return (
                  <li key={p.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div><p className="font-bold text-slate-900">Pedido W-{p.id}</p><p className="text-xs text-slate-500">{fechaCorta(p.creado_en)}</p></div>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${c}`}>{t}</span>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{p.items.map((i) => `${i.cantidad} × ${i.nombre}`).join(" · ")}</p>
                    <p className="mt-1 text-right font-bold text-slate-900">{soles(p.total)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        {cuenta && (
          <aside className="h-fit rounded-xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="mb-3 font-bold text-slate-900">Mis datos</h2>
            <form action={guardarMiCuenta} className="space-y-3">
              <label className="block"><span className="etiqueta">Nombre</span><input name="nombre" className="input" defaultValue={cuenta.nombre ?? ""} /></label>
              <label className="block"><span className="etiqueta">Celular</span><input name="telefono" className="input" defaultValue={cuenta.telefono ?? ""} inputMode="tel" /></label>
              <button className="w-full rounded-md bg-navy py-2.5 text-sm font-semibold text-white hover:bg-marca">Guardar</button>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
