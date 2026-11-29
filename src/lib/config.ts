export const NEGOCIO = {
  nombre: "HansTeck",
  ciudad: "Huaraz, Áncash",
  lema: "Accesorios de tecnología con entrega en Huaraz",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP || "51999999999",
  facebook: "https://www.facebook.com/",
  // Texto al pie del ticket de venta (cámbialo según tu política)
  pieTicket: "Garantía de 7 días presentando este ticket.",
};



export const soles = (n: number) =>
  "S/ " + Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const CANALES = ["whatsapp", "facebook", "marketplace", "web", "presencial", "otro"] as const;
export const METODOS_PAGO = ["yape", "plin", "efectivo", "tarjeta", "transferencia", "otro"] as const;
export const CATEGORIAS_GASTO = ["publicidad", "transporte", "empaque", "internet/celular", "otros"] as const;

// Limpia errores comunes al pegar variables en Vercel: espacios, comillas
// o el texto "NOMBRE=" delante del valor.
function limpiar(v: string | undefined) {
  return (v ?? "").trim().replace(/^[A-Z_]+=/, "").replace(/^["']|["']$/g, "").trim();
}

// Supabase ahora la llama "publishable key"; antes "anon key". Aceptamos ambas.
export const SUPABASE_URL = limpiar(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
export const SUPABASE_KEY = limpiar(
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

/** Devuelve el problema de configuración, o null si todo está bien. */
export function problemaSupabase(): string | null {
  if (!SUPABASE_URL && !SUPABASE_KEY) return "sin-configurar";
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL))
    return `NEXT_PUBLIC_SUPABASE_URL no es válida. Debe verse como https://xxxx.supabase.co (ahora empieza con "${SUPABASE_URL.slice(0, 12)}…").`;
  if (!SUPABASE_KEY) return "Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.";
  if (!/^(sb_publishable_|eyJ)/.test(SUPABASE_KEY))
    return "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no es válida. Debe empezar con sb_publishable_ (no uses la secret).";
  return null;
}

export const supabaseConfigurado = problemaSupabase() === null;
