import Link from "next/link";
import { Suspense } from "react";
import Cabecera from "@/components/tienda/Cabecera";
import { CarritoProvider } from "@/components/tienda/Carrito";
import { slugCategoria } from "@/components/tienda/util";
import { NEGOCIO } from "@/lib/config";
import { cargarCatalogo } from "@/lib/tienda";

export const revalidate = 60;

export default async function LayoutTienda({ children }: { children: React.ReactNode }) {
  const { categorias, puntos, demo, aviso } = await cargarCatalogo();
  return (
    <CarritoProvider whatsapp={NEGOCIO.whatsapp} puntos={puntos}>
      <Suspense><Cabecera categorias={categorias} whatsapp={NEGOCIO.whatsapp} /></Suspense>
      {(demo || aviso) && (
        <div className={`px-4 py-2 text-center text-xs ${aviso ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>
          {aviso ? `⚠️ Configuración: ${aviso}` : "Modo demostración: productos de ejemplo. Conecta Supabase para ver tu catálogo real."}
        </div>
      )}
      <main className="min-h-[60vh] bg-white">{children}</main>

      <section className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Entrega en Huaraz", "En puntos estratégicos de la ciudad, coordinados por WhatsApp."],
            ["Paga al recibir", "Yape, Plin o efectivo cuando tienes el producto en la mano."],
            ["Productos probados", "Revisamos cada producto antes de entregártelo."],
            ["Garantía", "Te respondemos ante cualquier falla de fábrica."],
          ].map(([t, d]) => (
            <div key={t} className="flex gap-3">
              <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy to-marca text-sm text-white shadow-md shadow-marca/25">✓</span>
              <div><p className="font-semibold text-slate-900">{t}</p><p className="text-sm text-slate-600">{d}</p></div>
            </div>
          ))}
        </div>
      </section>

      <footer className="fondo-panel text-white/70">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xl font-black text-white">HANS<span className="texto-degradado">TECK</span></p>
            <p className="mt-2 text-sm">{NEGOCIO.lema}.</p>
            <p className="mt-1 text-sm">{NEGOCIO.ciudad}, Perú</p>
          </div>
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-white">Categorías</p>
            <ul className="space-y-2 text-sm">{categorias.slice(0, 6).map((c) => <li key={c.id}><Link href={`/tienda?categoria=${slugCategoria(c.nombre)}`} className="hover:text-white">{c.nombre}</Link></li>)}</ul>
          </div>
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-white">Puntos de entrega</p>
            <ul className="space-y-2 text-sm">{puntos.slice(0, 5).map((p) => <li key={p.id}>{p.nombre}</li>)}{puntos.length === 0 && <li>Coordinamos por WhatsApp</li>}</ul>
          </div>
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-white">Contacto</p>
            <ul className="space-y-2 text-sm">
              <li><a className="hover:text-white" href={`https://wa.me/${NEGOCIO.whatsapp}`}>WhatsApp +{NEGOCIO.whatsapp}</a></li>
              <li><a className="hover:text-white" href={NEGOCIO.facebook}>Facebook · HansTeck</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs">© {new Date().getFullYear()} HansTeck · Todos los derechos reservados</div>
      </footer>
    </CarritoProvider>
  );
}
