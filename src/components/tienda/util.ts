import type { ProductoPublico } from "@/lib/types";

export const descuentoDe = (p: ProductoPublico) =>
  p.precio_antes && p.precio_antes > p.precio_venta ? Math.round((1 - p.precio_venta / p.precio_antes) * 100) : 0;

export const slugCategoria = (nombre: string) =>
  nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
