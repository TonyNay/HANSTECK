import { soles } from "@/lib/config";

// Mensajes de WhatsApp con formato profesional.
// WhatsApp muestra la vista previa (foto, nombre y precio) del PRIMER enlace del mensaje.
const LINEA = "━━━━━━━━━━━━━━━━━━";

export const enlaceProducto = (origen: string, slug: string) => `${origen}/producto/${slug}`;

export function mensajePedido(d: {
  origen: string; numero: number | null;
  items: { nombre: string; slug: string; cantidad: number; precio: number }[];
  total: number; nombre: string; telefono: string; punto: string | null; pago: string; notas: string;
}) {
  const unidades = d.items.reduce((s, x) => s + x.cantidad, 0);
  return [
    `*HANSTECK · ${d.numero ? `PEDIDO W-${d.numero}` : "NUEVO PEDIDO"}*`,
    "Hola, quisiera confirmar el siguiente pedido realizado en la tienda web:",
    LINEA,
    ...d.items.flatMap((x, i) => [
      `*${i + 1}. ${x.nombre}*`,
      `   ${x.cantidad} × ${soles(x.precio)}  →  *${soles(x.cantidad * x.precio)}*`,
      `   ${enlaceProducto(d.origen, x.slug)}`,
    ]),
    LINEA,
    `Productos: ${unidades} unidad(es)`,
    `*TOTAL A PAGAR: ${soles(d.total)}*`,
    "",
    "*DATOS DE ENTREGA*",
    `▪ Cliente: ${d.nombre}`,
    d.telefono ? `▪ Celular: ${d.telefono}` : null,
    `▪ Punto de entrega: ${d.punto ?? "Por coordinar"}`,
    `▪ Forma de pago: ${d.pago} (contra entrega)`,
    d.notas ? `▪ Indicaciones: ${d.notas}` : null,
    "",
    d.numero ? `_Pedido registrado con el código W-${d.numero}. Precios según la tienda web._` : "_Precios según la tienda web._",
    "Quedo atento(a) a la confirmación. Gracias.",
  ].filter((l) => typeof l === "string").join("\n");
}

export function mensajeConsulta(d: { origen: string; nombre: string; slug: string; precio: number; antes?: number | null }) {
  return [
    "*HANSTECK · CONSULTA DE PRODUCTO*",
    "Hola, me interesa este producto:",
    "",
    enlaceProducto(d.origen, d.slug),
    "",
    `▪ Producto: *${d.nombre}*`,
    `▪ Precio: *${soles(d.precio)}*${d.antes && d.antes > d.precio ? ` (antes ${soles(d.antes)})` : ""}`,
    "",
    "¿Tienen disponibilidad para entrega en Huaraz?",
  ].join("\n");
}
