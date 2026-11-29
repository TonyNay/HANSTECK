import Link from "next/link";
import { cerrarSesion } from "../actions";
import { problemaSupabase } from "@/lib/config";
import { MENU, NOMBRE_ROL } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const problema = problemaSupabase();
  if (problema) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <div className="tarjeta space-y-2">
          <h1 className="text-xl font-bold">Falta conectar Supabase</h1>
          {problema !== "sin-configurar" && <p className="rounded bg-red-50 p-2 text-sm text-red-800">{problema}</p>}
          <p className="text-sm text-gray-600">
            Revisa las variables en Vercel (Settings → Environment Variables) y vuelve a desplegar. Los pasos están en el README.
          </p>
        </div>
      </main>
    );
  }

  const perfil = await obtenerPerfil();
  const menu = MENU.filter((m) => m.roles.includes(perfil.rol));
  const movil = menu.filter((m) => m.movil).slice(0, 4);

  return (
    <div className="min-h-screen pb-20 sm:pb-0 sm:pl-56">
      {/* Menú lateral (computadora) */}
      <nav className="no-print fixed inset-y-0 left-0 z-20 hidden w-56 flex-col gap-0.5 border-r bg-white p-3 sm:flex">
        <Link href="/" className="mb-1 px-3 py-2 text-xl font-extrabold text-marca">HansTeck</Link>
        <p className="mb-3 px-3 text-xs text-gray-500">{perfil.nombre} · {NOMBRE_ROL[perfil.rol]}</p>
        {menu.map((m) => (
          <Link key={m.href} href={m.href} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-marca">
            <span>{m.icono}</span>{m.texto}
          </Link>
        ))}
        <form action={cerrarSesion} className="mt-auto">
          <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-gray-500 hover:bg-gray-100">Cerrar sesión</button>
        </form>
      </nav>

      {/* Barra inferior (celular) */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-20 flex justify-around border-t bg-white sm:hidden">
        {movil.map((m) => (
          <Link key={m.href} href={m.href} className="flex flex-col items-center gap-0.5 px-2 py-2 text-[11px] text-gray-700">
            <span className="text-lg">{m.icono}</span>{m.texto}
          </Link>
        ))}
        <details className="relative">
          <summary className="flex list-none flex-col items-center gap-0.5 px-2 py-2 text-[11px] text-gray-700">
            <span className="text-lg">☰</span>Más
          </summary>
          <div className="absolute bottom-14 right-1 w-48 rounded-xl border bg-white p-2 shadow-xl">
            {menu.filter((m) => !movil.includes(m)).map((m) => (
              <Link key={m.href} href={m.href} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-gray-100">
                <span>{m.icono}</span>{m.texto}
              </Link>
            ))}
            <form action={cerrarSesion}>
              <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-gray-500 hover:bg-gray-100">Cerrar sesión</button>
            </form>
          </div>
        </details>
      </nav>

      <main className="mx-auto max-w-5xl p-4 sm:p-6">{children}</main>
    </div>
  );
}
