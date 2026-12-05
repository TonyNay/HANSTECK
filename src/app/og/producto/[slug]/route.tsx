import { ImageResponse } from "next/og";
import { fuentesOG } from "@/lib/fuentes-og";
import { soles } from "@/lib/config";
import { cargarCatalogo } from "@/lib/tienda";

// Tarjeta de vista previa del producto (la que muestra WhatsApp al compartir el enlace)
export const revalidate = 300;

async function fotoComoDato(url: string | null) {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const tipo = r.headers.get("content-type") ?? "";
    if (!r.ok || !/image\/(png|jpe?g)/.test(tipo)) return null; // el generador no admite webp
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 3_000_000) return null;
    return `data:${tipo};base64,${buf.toString("base64")}`;
  } catch { return null; }
}

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { productos } = await cargarCatalogo();
  const p = productos.find((x) => x.slug === slug);
  const foto = await fotoComoDato(p?.imagen_url ?? null);
  const nombre = p?.nombre ?? "HansTeck";
  const antes = p?.precio_antes && p.precio_antes > p.precio_venta ? p.precio_antes : null;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", color: "white", fontFamily: "Inter", fontWeight: 800,
        background: "radial-gradient(circle at 30% 50%, rgba(56,189,248,0.35), transparent 45%), linear-gradient(135deg, #030812 0%, #0b1f3a 55%, #1d6fe8 140%)" }}>
        <div style={{ width: 560, display: "flex", alignItems: "center", justifyContent: "center", padding: 50 }}>
          <div style={{ width: 460, height: 460, borderRadius: 40, background: "white", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 30px 60px rgba(0,0,0,0.45)" }}>
            {foto
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={foto} alt="" width={400} height={400} style={{ objectFit: "contain" }} />
              : <div style={{ fontSize: 120, fontWeight: 900, color: "#0b1f3a", display: "flex" }}>HT</div>}
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", paddingRight: 60 }}>
          <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: 2, display: "flex" }}>HANS<span style={{ color: "#38bdf8" }}>TECK</span></div>
          <div style={{ marginTop: 24, fontSize: nombre.length > 40 ? 44 : 54, fontWeight: 800, lineHeight: 1.1 }}>{nombre}</div>
          <div style={{ marginTop: 28, display: "flex", alignItems: "baseline", gap: 18 }}>
            <span style={{ fontSize: 72, fontWeight: 900, color: "#7dd3fc" }}>{p ? soles(p.precio_venta) : ""}</span>
            {antes && <span style={{ fontSize: 34, color: "rgba(255,255,255,0.5)", textDecoration: "line-through" }}>{soles(antes)}</span>}
          </div>
          <div style={{ marginTop: 28, display: "flex", gap: 12, fontSize: 22 }}>
            {[p && p.stock > 0 ? "Disponible" : "Consultar stock", "Entrega en Huaraz", "Paga al recibir"].map((t) => (
              <div key={t} style={{ display: "flex", alignItems: "center", padding: "10px 20px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.3)", background: "rgba(255,255,255,0.08)" }}>{t}</div>
            ))}
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: await fuentesOG() },
  );
}
