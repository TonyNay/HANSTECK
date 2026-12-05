import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { NEGOCIO } from "@/lib/config";

const inter = Inter({ subsets: ["latin"] });

// Dirección pública del sitio, para que WhatsApp y Facebook muestren la vista previa con foto
const SITIO = process.env.NEXT_PUBLIC_SITE_URL
  || (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}`
  : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  openGraph: { type: "website", siteName: NEGOCIO.nombre, locale: "es_PE" },
  title: `${NEGOCIO.nombre} | ${NEGOCIO.lema}`,
  description: "Audífonos, cargadores, parlantes y accesorios de celular. Pide por WhatsApp y recibe en puntos de entrega de Huaraz. Pago con Yape, Plin o efectivo.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#0b1f3a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={`${inter.className} antialiased`}>{children}</body>
    </html>
  );
}
