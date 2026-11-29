export type Rol = "admin" | "vendedor" | "almacen";

export const NOMBRE_ROL: Record<Rol, string> = {
  admin: "Administrador",
  vendedor: "Vendedor / Caja",
  almacen: "Almacén",
};

// Qué secciones del panel puede abrir cada rol (como los permisos de GestiónPRO)
export const MENU: { href: string; texto: string; icono: string; roles: Rol[]; movil?: boolean }[] = [
  { href: "/admin", texto: "Resumen", icono: "📊", roles: ["admin", "vendedor", "almacen"], movil: true },
  { href: "/admin/ventas/nueva", texto: "Vender", icono: "➕", roles: ["admin", "vendedor"], movil: true },
  { href: "/admin/ventas", texto: "Ventas", icono: "🧾", roles: ["admin", "vendedor"], movil: true },
  { href: "/admin/caja", texto: "Caja", icono: "💵", roles: ["admin", "vendedor"], movil: true },
  { href: "/admin/productos", texto: "Productos", icono: "📦", roles: ["admin", "vendedor", "almacen"], movil: true },
  { href: "/admin/compras", texto: "Compras", icono: "🚚", roles: ["admin", "almacen"] },
  { href: "/admin/clientes", texto: "Clientes", icono: "👥", roles: ["admin", "vendedor"] },
  { href: "/admin/proveedores", texto: "Proveedores", icono: "🏭", roles: ["admin", "almacen"] },
  { href: "/admin/gastos", texto: "Gastos", icono: "💸", roles: ["admin"] },
  { href: "/admin/reportes", texto: "Reportes", icono: "📈", roles: ["admin", "almacen"] },
  { href: "/admin/usuarios", texto: "Usuarios", icono: "🔐", roles: ["admin"] },
];

// Acciones dentro de una sección que solo algunos roles pueden hacer
export const PUEDE = {
  editarProductos: ["admin", "almacen"] as Rol[],
  verCostos: ["admin", "almacen"] as Rol[],
  verGanancias: ["admin"] as Rol[],
  anularVentas: ["admin"] as Rol[],
};

export function puede(rol: Rol | null | undefined, roles: Rol[]) {
  return Boolean(rol && roles.includes(rol));
}

/** Rol con acceso a una ruta del panel: se usa la entrada de menú más específica. */
export function puedeAbrir(rol: Rol, ruta: string) {
  if (ruta.startsWith("/admin/ventas/") && ruta.endsWith("/ticket")) return puede(rol, ["admin", "vendedor"]);
  const entrada = [...MENU]
    .sort((a, b) => b.href.length - a.href.length)
    .find((m) => ruta === m.href || ruta.startsWith(m.href + "/"));
  return entrada ? entrada.roles.includes(rol) : true;
}
