export type Rol = "admin" | "vendedor" | "almacen";

export const NOMBRE_ROL: Record<Rol, string> = {
  admin: "Administrador",
  vendedor: "Vendedor / Caja",
  almacen: "Almacén",
};

const TODOS: Rol[] = ["admin", "vendedor", "almacen"];
const VENTAS: Rol[] = ["admin", "vendedor"];
const ALMACEN: Rol[] = ["admin", "almacen"];
const ADMIN: Rol[] = ["admin"];

export type ItemMenu = { href: string; texto: string; roles: Rol[] };
export type GrupoMenu = { titulo: string; icono: string; items: ItemMenu[] };

// Menú del sistema por módulos, como GestiónPRO
export const MENU: GrupoMenu[] = [
  { titulo: "Inicio", icono: "▦", items: [{ href: "/admin", texto: "Panel principal", roles: TODOS }] },
  {
    titulo: "Ventas", icono: "◈", items: [
      { href: "/admin/ventas/nueva", texto: "Nueva venta", roles: VENTAS },
      { href: "/admin/ventas/pedidos-web", texto: "Pedidos de la web", roles: VENTAS },
      { href: "/admin/ventas", texto: "Listado de ventas", roles: VENTAS },
      { href: "/admin/ventas/correcciones", texto: "Correcciones", roles: VENTAS },
    ],
  },
  {
    titulo: "Compras", icono: "⬒", items: [
      { href: "/admin/compras/nueva", texto: "Nuevo pedido", roles: ALMACEN },
      { href: "/admin/compras", texto: "Pedidos a proveedores", roles: ALMACEN },
    ],
  },
  {
    titulo: "Caja", icono: "▣", items: [
      { href: "/admin/caja", texto: "Mi caja", roles: VENTAS },
      { href: "/admin/caja/administracion", texto: "Administración de cajas", roles: ADMIN },
    ],
  },
  {
    titulo: "Inventario", icono: "▤", items: [
      { href: "/admin/productos", texto: "Stock de productos", roles: TODOS },
      { href: "/admin/inventario/precios", texto: "Precios", roles: TODOS },
      { href: "/admin/inventario/promociones", texto: "Promociones y destacados", roles: ADMIN },
      { href: "/admin/inventario/kardex", texto: "Kardex / movimientos", roles: ALMACEN },
      { href: "/admin/inventario/categorias", texto: "Categorías", roles: ALMACEN },
    ],
  },
  {
    titulo: "Reportes", icono: "◩", items: [
      { href: "/admin/reportes?tipo=ventas", texto: "Reporte de ventas", roles: ADMIN },
      { href: "/admin/reportes?tipo=compras", texto: "Reporte de compras", roles: ALMACEN },
      { href: "/admin/reportes?tipo=recargas", texto: "Reporte de recargas", roles: ALMACEN },
      { href: "/admin/reportes?tipo=productos", texto: "Reporte de productos", roles: ALMACEN },
      { href: "/admin/reportes?tipo=stock", texto: "Stock bajo", roles: ALMACEN },
    ],
  },
  {
    titulo: "Administración", icono: "⚙", items: [
      { href: "/admin/clientes", texto: "Clientes", roles: VENTAS },
      { href: "/admin/proveedores", texto: "Proveedores", roles: ALMACEN },
      { href: "/admin/gastos", texto: "Gastos", roles: ADMIN },
      { href: "/admin/sedes", texto: "Sedes / puntos de entrega", roles: ADMIN },
      { href: "/admin/usuarios", texto: "Usuarios y roles", roles: ADMIN },
    ],
  },
  { titulo: "Ayuda", icono: "?", items: [{ href: "/admin/manual", texto: "Manual de usuario", roles: TODOS }, { href: "/admin/perfil", texto: "Mi perfil", roles: TODOS }] },
];

// Accesos rápidos de la barra inferior en el celular
export const MENU_MOVIL: ItemMenu[] = [
  { href: "/admin", texto: "Inicio", roles: TODOS },
  { href: "/admin/ventas/nueva", texto: "Vender", roles: VENTAS },
  { href: "/admin/ventas", texto: "Ventas", roles: VENTAS },
  { href: "/admin/productos", texto: "Stock", roles: TODOS },
];

// Acciones dentro de una sección que solo algunos roles pueden hacer
export const PUEDE = {
  editarProductos: ALMACEN,
  cambiarPrecios: ADMIN,
  verCostos: ALMACEN,
  verGanancias: ADMIN,
  anularVentas: ADMIN,
  verTodasLasVentas: ADMIN,
};

export function puede(rol: Rol | null | undefined, roles: Rol[]) {
  return Boolean(rol && roles.includes(rol));
}

const RUTAS = MENU.flatMap((g) => g.items).map((i) => ({ ...i, ruta: i.href.split("?")[0] }));

/** Rol con acceso a una ruta del panel: se usa la entrada de menú más específica. */
export function puedeAbrir(rol: Rol, ruta: string) {
  if (ruta.startsWith("/admin/ticket/")) return puede(rol, VENTAS);
  if (ruta.startsWith("/admin/reportes")) return puede(rol, ALMACEN);
  const candidatas = RUTAS.filter((m) => ruta === m.ruta || ruta.startsWith(m.ruta + "/")).sort((a, b) => b.ruta.length - a.ruta.length);
  if (candidatas.length === 0) return true;
  const largo = candidatas[0].ruta.length;
  return candidatas.filter((c) => c.ruta.length === largo).some((c) => c.roles.includes(rol));
}
