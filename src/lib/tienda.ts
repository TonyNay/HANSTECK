import "server-only";
import { cache } from "react";
import { problemaSupabase } from "@/lib/config";
import { categoriasDemo, productosDemo } from "@/lib/demo";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Categoria, ProductoPublico, PuntoEntrega } from "@/lib/types";

const BASE = "id, nombre, slug, descripcion, marca, categoria_id, precio_venta, precio_antes, stock, imagen_url, destacado, creado_en";

export type Catalogo = { categorias: Categoria[]; productos: ProductoPublico[]; puntos: PuntoEntrega[]; demo: boolean; aviso: string | null };

/** Catálogo público (se reutiliza en la misma petición). */
export const cargarCatalogo = cache(async (): Promise<Catalogo> => {
  const problema = problemaSupabase();
  if (problema) {
    return { categorias: categoriasDemo, productos: productosDemo, puntos: [], demo: true, aviso: problema === "sin-configurar" ? null : problema };
  }
  const supabase = await crearClienteServidor();
  const leerProductos = async () => {
    // Con la migración 03 se leen también características y garantía
    const r = await supabase.from("productos").select(`${BASE}, caracteristicas, garantia`).eq("activo", true).order("destacado", { ascending: false }).order("nombre");
    if (!r.error) return r;
    return supabase.from("productos").select(BASE).eq("activo", true).order("destacado", { ascending: false }).order("nombre");
  };
  const [cats, prods, pts] = await Promise.all([
    supabase.from("categorias").select("id, nombre, orden").order("orden"),
    leerProductos(),
    supabase.from("puntos_entrega").select("id, nombre, referencia, activo").eq("activo", true),
  ]);
  return {
    categorias: (cats.data ?? []) as Categoria[],
    productos: (prods.data ?? []) as ProductoPublico[],
    puntos: (pts.data ?? []) as PuntoEntrega[],
    demo: false,
    aviso: prods.error ? `No se pudo leer el catálogo: ${prods.error.message}` : null,
  };
});

export { descuentoDe, slugCategoria } from "@/components/tienda/util";
