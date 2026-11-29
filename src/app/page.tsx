import Catalogo from "@/components/Catalogo";
import { NEGOCIO, problemaSupabase } from "@/lib/config";
import { categoriasDemo, productosDemo } from "@/lib/demo";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Categoria, ProductoPublico, PuntoEntrega } from "@/lib/types";

export const revalidate = 60;

async function cargarDatos() {
  const problema = problemaSupabase();
  if (problema) {
    return {
      categorias: categoriasDemo, productos: productosDemo, puntos: [] as PuntoEntrega[], demo: true,
      aviso: problema === "sin-configurar" ? null : problema,
    };
  }
  const supabase = await crearClienteServidor();
  const [cats, prods, pts] = await Promise.all([
    supabase.from("categorias").select("id, nombre, orden").order("orden"),
    supabase
      .from("productos")
      .select("id, nombre, slug, descripcion, marca, categoria_id, precio_venta, precio_antes, stock, imagen_url, destacado")
      .eq("activo", true)
      .order("destacado", { ascending: false })
      .order("nombre"),
    supabase.from("puntos_entrega").select("id, nombre, referencia, activo").eq("activo", true),
  ]);
  return {
    categorias: (cats.data ?? []) as Categoria[],
    productos: (prods.data ?? []) as ProductoPublico[],
    puntos: (pts.data ?? []) as PuntoEntrega[],
    demo: false,
    aviso: prods.error ? `No se pudo leer el catálogo: ${prods.error.message}` : null,
  };
}

export default async function Inicio() {
  const { categorias, productos, puntos, demo, aviso } = await cargarDatos();

  return (
    <main className="min-h-screen">
      <header className="bg-gradient-to-br from-marca to-marca-oscuro text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
          <p className="text-sm font-medium uppercase tracking-widest text-white/70">{NEGOCIO.ciudad}</p>
          <h1 className="mt-1 text-4xl font-extrabold sm:text-5xl">{NEGOCIO.nombre}</h1>
          <p className="mt-3 max-w-xl text-lg text-white/90">{NEGOCIO.lema}. Pide por WhatsApp y paga al recibir.</p>
          <ul className="mt-6 flex flex-wrap gap-2 text-sm">
            {["Yape · Plin · Efectivo", "Entrega en puntos de Huaraz", "Productos probados"].map((t) => (
              <li key={t} className="rounded-full bg-white/15 px-3 py-1">{t}</li>
            ))}
          </ul>
        </div>
      </header>

      {aviso && (
        <div className="mx-auto mt-4 max-w-6xl px-4">
          <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">⚠️ Configuración: {aviso}</p>
        </div>
      )}

      {demo && (
        <div className="mx-auto mt-4 max-w-6xl px-4">
          <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Modo demostración: estos productos son de ejemplo. Conecta Supabase para ver tu catálogo real.
          </p>
        </div>
      )}

      <Catalogo categorias={categorias} productos={productos} puntos={puntos} whatsapp={NEGOCIO.whatsapp} />

      <footer className="mt-16 border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-gray-600 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} {NEGOCIO.nombre} · {NEGOCIO.ciudad}</p>
          <p>
            <a className="hover:underline" href={`https://wa.me/${NEGOCIO.whatsapp}`}>WhatsApp</a>
            {" · "}
            <a className="hover:underline" href={NEGOCIO.facebook}>Facebook</a>
          </p>
        </div>
      </footer>
    </main>
  );
}
