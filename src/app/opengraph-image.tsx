import { ImageResponse } from "next/og";
import { fuentesOG } from "@/lib/fuentes-og";

// Imagen de vista previa (WhatsApp, Facebook) para la tienda y productos sin foto
export const alt = "HansTeck · Accesorios de tecnología en Huaraz";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Imagen() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, color: "white", fontFamily: "Inter", fontWeight: 800,
        background: "radial-gradient(circle at 80% 30%, rgba(56,189,248,0.45), transparent 45%), linear-gradient(135deg, #030812 0%, #0b1f3a 50%, #1d6fe8 130%)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 96, height: 96, borderRadius: 24, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44, fontWeight: 900,
            background: "linear-gradient(135deg, #38bdf8, #1d6fe8)" }}>HT</div>
          <div style={{ fontSize: 76, fontWeight: 900, letterSpacing: -2, display: "flex" }}>HANS<span style={{ color: "#38bdf8" }}>TECK</span></div>
        </div>
        <div style={{ marginTop: 36, fontSize: 44, fontWeight: 700 }}>Accesorios de tecnología</div>
        <div style={{ marginTop: 12, fontSize: 30, color: "rgba(255,255,255,0.7)" }}>Audífonos · Cargadores · Parlantes — Entrega en Huaraz</div>
        <div style={{ marginTop: 40, display: "flex", gap: 16, fontSize: 24 }}>
          {["Paga al recibir", "Yape · Plin · Efectivo", "Garantía"].map((t) => (
            <div key={t} style={{ display: "flex", alignItems: "center", padding: "12px 24px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.3)", background: "rgba(255,255,255,0.08)" }}>{t}</div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: await fuentesOG() },
  );
}
