export type Categoria = { id: number; nombre: string; orden: number };

export type ProductoPublico = {
  id: number;
  nombre: string;
  slug: string;
  descripcion: string | null;
  marca: string | null;
  categoria_id: number | null;
  precio_venta: number;
  precio_antes: number | null;
  stock: number;
  imagen_url: string | null;
  destacado: boolean;
  caracteristicas?: string | null;
  garantia?: string | null;
  creado_en?: string;
};

export type Producto = ProductoPublico & {
  precio_costo: number;
  stock_minimo: number;
  activo: boolean;
};

export type PuntoEntrega = { id: number; nombre: string; referencia: string | null; activo: boolean };
