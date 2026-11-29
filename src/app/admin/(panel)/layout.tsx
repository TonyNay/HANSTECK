import Link from "next/link";
import { cerrarSesion } from "../actions";
import { supabaseConfigurado } from "@/lib/config";

export const dynamic = "force-dynamic";

const MENU = [
  { href: "/admin", texto: "Resumen", icono: "📊" },
  { href: "/admin/ventas/nueva", texto: "Vender", icono: "➕" },
  { href: "/admin/ventas", texto: "Ventas", icono: "🧾" },
  { href: "/admin/productos", texto: "Productos", icono: "📦" },
  { href: "/admin/compras", texto: "Compras", icono: "🚚" },
  { href: "/admin/gastos", texto: "Gastos", icono: "💸" },
];

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigurado) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <div className="tarjeta space-y-2">
          <h1 className="text-xl font-bold">Falta conectar Supabase</h1>
          <p className="text-sm text-gray-600">
            Crea el archivo <code>.env.local</code> con las variables de <code>.env.example</code> y vuelve a iniciar la app.
            Los pasos están en el README.
          </p>
        </div>
      </main>
    );
  }
  return (
    <div className="min-h-screen pb-20 sm:pb-0 sm:pl-52">
      <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t bg-white sm:inset-y-0 sm:left-0 sm:right-auto sm:w-52 sm:flex-col sm:justify-start sm:gap-1 sm:border-r sm:border-t-0 sm:p-3">
        <Link href="/" className="mb-4 hidden px-3 py-2 text-xl font-extrabold text-marca sm:block">HansTeck</Link>
        {MENU.map((m) => (
          <Link key={m.href} href={m.href} className="flex flex-col items-center gap-0.5 px-2 py-2 text-[11px] text-gray-700 hover:text-marca sm:flex-row sm:gap-2 sm:rounded-lg sm:px-3 sm:text-sm sm:hover:bg-gray-100">
            <span className="text-lg sm:text-base">{m.icono}</span>{m.texto}
          </Link>
        ))}
        <form action={cerrarSesion} className="hidden sm:mt-auto sm:block">
          <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-gray-500 hover:bg-gray-100">Cerrar sesión</button>
        </form>
      </nav>
      <main className="mx-auto max-w-5xl p-4 sm:p-6">{children}</main>
    </div>
  );
}
