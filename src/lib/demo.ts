import type { Categoria, ProductoPublico } from "./types";

// Datos de ejemplo para ver la web antes de conectar Supabase
export const categoriasDemo: Categoria[] = [
  { id: 1, nombre: "Audífonos", orden: 1 },
  { id: 2, nombre: "Cargadores y cables", orden: 2 },
  { id: 3, nombre: "Parlantes", orden: 3 },
  { id: 4, nombre: "Accesorios de celular", orden: 4 },
];

const p = (id: number, nombre: string, cat: number, precio: number, stock: number, extra: Partial<ProductoPublico> = {}): ProductoPublico => ({
  id, nombre, slug: `demo-${id}`, descripcion: null, marca: null, categoria_id: cat,
  precio_venta: precio, precio_antes: null, stock, imagen_url: null, destacado: false, ...extra,
});

export const productosDemo: ProductoPublico[] = [
  p(1, "Audífonos Bluetooth TWS", 1, 45, 8, { destacado: true, precio_antes: 60, descripcion: "Estuche de carga, hasta 20 h de batería.", caracteristicas: "Bluetooth 5.3\nHasta 20 h con el estuche\nMicrófono para llamadas\nControl táctil", garantia: "7 días por falla de fábrica" }),
  p(2, "Audífonos con cable tipo C", 1, 18, 15),
  p(3, "Cargador rápido 20W USB-C", 2, 35, 10, { destacado: true, descripcion: "Compatible con iPhone y Android." }),
  p(4, "Cable USB-C a USB-C 1 m", 2, 12, 25),
  p(5, "Cable Lightning 1 m", 2, 15, 0),
  p(6, "Parlante Bluetooth portátil", 3, 65, 4, { destacado: true, descripcion: "Resistente al agua, con radio FM." }),
  p(7, "Power bank 10 000 mAh", 4, 55, 6),
  p(8, "Soporte de celular para auto", 4, 20, 9),
];
