import { Suspense } from "react";
import { cerrarSesion } from "../actions";
import Shell from "@/components/admin/Shell";
import { problemaSupabase } from "@/lib/config";
import { MENU, MENU_MOVIL, NOMBRE_ROL } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const problema = problemaSupabase();
  if (problema) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <div className="tarjeta space-y-2">
          <h1 className="text-xl font-bold">Falta conectar Supabase</h1>
          {problema !== "sin-configurar" && <p className="rounded bg-red-50 p-2 text-sm text-red-800">{problema}</p>}
          <p className="text-sm text-slate-600">Revisa las variables en Vercel (Settings → Environment Variables), márcalas para Production y Preview, y vuelve a desplegar.</p>
        </div>
      </main>
    );
  }

  const perfil = await obtenerPerfil();
  const supabase = await crearClienteServidor();
  const [corr, pend, prods, web] = await Promise.all([
    supabase.from("ventas").select("id", { count: "exact", head: true }).not("solicitud_correccion", "is", null).neq("estado", "anulada"),
    supabase.from("ventas").select("id", { count: "exact", head: true }).eq("estado", "pendiente"),
    supabase.from("productos").select("stock, stock_minimo").eq("activo", true),
    supabase.from("pedidos_web").select("id", { count: "exact", head: true }).eq("estado", "nuevo"),
  ]);

  const menu = MENU.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(perfil.rol)) })).filter((g) => g.items.length > 0);
  const nombre = perfil.nombre || perfil.email || "Usuario";
  const iniciales = nombre.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

  return (
    <Suspense>
      <Shell
        menu={menu}
        movil={MENU_MOVIL.filter((m) => m.roles.includes(perfil.rol))}
        usuario={{ nombre, rol: NOMBRE_ROL[perfil.rol], iniciales }}
        alertas={{
          correcciones: corr.count ?? 0,
          pendientes: pend.count ?? 0,
          stockBajo: (prods.data ?? []).filter((p) => p.stock <= p.stock_minimo).length,
          pedidosWeb: web.count ?? 0,
        }}
        cerrarSesion={cerrarSesion}
      >
        {children}
      </Shell>
    </Suspense>
  );
}
