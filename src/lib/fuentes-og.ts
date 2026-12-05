import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Inter (licencia OFL) para que las vistas previas se vean en negrita y profesionales
export async function fuentesOG() {
  const leer = (n: string) => readFile(join(process.cwd(), "src/fuentes", n)).catch(() => null);
  const [f800, f900] = await Promise.all([leer("inter-latin-800-normal.woff"), leer("inter-latin-900-normal.woff")]);
  return [
    ...(f800 ? [{ name: "Inter", data: f800, weight: 800 as const, style: "normal" as const }] : []),
    ...(f900 ? [{ name: "Inter", data: f900, weight: 900 as const, style: "normal" as const }] : []),
  ];
}
