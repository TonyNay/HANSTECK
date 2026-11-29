export const NEGOCIO = {
  nombre: "HansTeck",
  ciudad: "Huaraz, Áncash",
  lema: "Accesorios de tecnología con entrega en Huaraz",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP || "51999999999",
  facebook: "https://www.facebook.com/",
};

export const supabaseConfigurado = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
);

export const soles = (n: number) =>
  "S/ " + Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const CANALES = ["whatsapp", "facebook", "marketplace", "web", "presencial", "otro"] as const;
export const METODOS_PAGO = ["yape", "plin", "efectivo", "transferencia", "otro"] as const;
export const CATEGORIAS_GASTO = ["publicidad", "transporte", "empaque", "internet/celular", "otros"] as const;

// Supabase ahora la llama "publishable key"; antes "anon key". Aceptamos ambas.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
