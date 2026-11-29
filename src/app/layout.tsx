import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { NEGOCIO } from "@/lib/config";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: `${NEGOCIO.nombre} | ${NEGOCIO.lema}`,
  description: "Audífonos, cargadores, parlantes y accesorios de celular. Pide por WhatsApp y recibe en puntos de entrega de Huaraz. Pago con Yape, Plin o efectivo.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#0f62fe" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={`${inter.className} antialiased`}>{children}</body>
    </html>
  );
}
