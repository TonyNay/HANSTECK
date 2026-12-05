import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fuentes para las imágenes de vista previa (WhatsApp / Facebook)
  outputFileTracingIncludes: { "/og/producto/[slug]": ["./src/fuentes/*.woff"], "/opengraph-image": ["./src/fuentes/*.woff"] },
  experimental: {
    serverActions: { bodySizeLimit: "6mb" }, // fotos tomadas con el celular
  },
};

export default nextConfig;
