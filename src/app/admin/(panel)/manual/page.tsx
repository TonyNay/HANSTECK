import Link from "next/link";
import { Encabezado } from "@/components/admin/ui";
import BotonImprimir from "@/components/admin/BotonImprimir";
import { NOMBRE_ROL, type Rol } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";

type Seccion = { id: string; titulo: string; roles: Rol[]; pasos: string[]; consejo?: string; enlace?: string };

const SECCIONES: Seccion[] = [
  { id: "inicio", titulo: "1. Ingreso y panel principal", roles: ["admin", "vendedor", "almacen"], enlace: "/admin", pasos: [
    "Entra a la dirección de la tienda seguida de /admin e inicia sesión con tu correo y contraseña.",
    "El panel principal muestra tus ventas del día y del mes, el gráfico de los últimos 14 días, productos con stock bajo y las últimas ventas.",
    "En el celular, el menú está en el botón ☰. Puedes instalar el sistema como app: menú del navegador → Agregar a pantalla de inicio.",
  ] },
  { id: "caja", titulo: "2. Abrir y cerrar mi caja", roles: ["admin", "vendedor"], enlace: "/admin/caja", pasos: [
    "Al empezar el día ve a Caja → Mi caja, escribe el efectivo con el que empiezas (sencillo) y toca Abrir caja.",
    "Si sale o entra dinero que no es una venta (pasaje, almuerzo, cambio), regístralo como egreso o ingreso con su detalle.",
    "Al terminar, cuenta el efectivo, escríbelo en Cerrar caja. El sistema calcula si sobra o falta dinero.",
  ], consejo: "Las ventas por Yape, Plin o tarjeta no suman al efectivo de la caja; se muestran aparte." },
  { id: "venta", titulo: "3. Registrar una venta", roles: ["admin", "vendedor"], enlace: "/admin/ventas/nueva", pasos: [
    "Ve a Ventas → Nueva venta. Busca el producto por nombre o escanea su código de barras (Enter lo agrega).",
    "Ajusta cantidades. Si das un descuento, cambia el precio unitario en el detalle.",
    "Elige o escribe el cliente (opcional), el canal (WhatsApp, Facebook, Marketplace…), la sede o punto de entrega y el método de pago.",
    "Marca si se entregó ahora o está por entregar y toca Registrar venta. El stock se descuenta solo.",
    "Al terminar puedes imprimir o guardar el ticket en PDF para enviarlo al cliente.",
  ] },
  { id: "listado", titulo: "4. Listado de ventas", roles: ["admin", "vendedor"], enlace: "/admin/ventas", pasos: [
    "Filtra por fechas (desde / hasta), sede, estado, método de pago, canal o busca por número, cliente o celular.",
    "Desde cada venta puedes ver el ticket, duplicarla o marcar como entregado un pedido pendiente.",
    "El vendedor ve solo sus ventas; el administrador ve las de todos y puede filtrar por vendedor.",
  ] },
  { id: "correccion", titulo: "5. Corregir una venta mal registrada", roles: ["admin", "vendedor"], enlace: "/admin/ventas/correcciones", pasos: [
    "Vendedor: en el listado toca Reportar error en la venta y explica qué está mal.",
    "Administrador: en Ventas → Correcciones revisa el motivo y toca Aprobar y anular (el stock regresa) o Rechazar.",
    "Vendedor: en Correcciones, en la venta anulada toca Volver a registrar. Se abre una venta nueva con los mismos productos para corregirla.",
  ], consejo: "Solo el administrador puede anular ventas. Así queda control de cada corrección." },
  { id: "compras", titulo: "6. Compras y pedidos a proveedores", roles: ["admin", "almacen"], enlace: "/admin/compras/nueva", pasos: [
    "Ve a Compras → Nuevo pedido, elige el proveedor y agrega los productos con su cantidad y costo unitario.",
    "Si ya tienes la mercadería, elige Ya la recibí: el stock sube al instante. Si aún no llega, elige Pedido por llegar.",
    "Cuando llegue el pedido, en Pedidos a proveedores toca Recibir. El costo promedio del producto se recalcula solo.",
  ] },
  { id: "inventario", titulo: "7. Inventario, precios y kardex", roles: ["admin", "almacen", "vendedor"], enlace: "/admin/productos", pasos: [
    "Stock de productos: lista con filtros por categoría y estado del stock. Toca un producto para ver su ficha y su kardex.",
    "Para crear un producto: Stock de productos → Nuevo producto. Agrega foto, características y garantía para que se vea bien en la tienda.",
    "Precios: el administrador puede cambiar varios precios a la vez; cada cambio queda en el historial.",
    "Kardex: todos los movimientos de stock con fecha, tipo, referencia y usuario.",
  ] },
  { id: "reportes", titulo: "8. Reportes", roles: ["admin", "almacen"], enlace: "/admin/reportes", pasos: [
    "Elige el reporte: ventas, compras, recargas de stock, productos o stock bajo, y el rango de fechas.",
    "Descarga en Excel o usa Imprimir / PDF para guardarlo o enviarlo.",
  ] },
  { id: "admin", titulo: "9. Administración (solo administrador)", roles: ["admin"], enlace: "/admin/usuarios", pasos: [
    "Usuarios: crea el usuario en Supabase (Authentication → Add user) y aquí asígnale su rol o desactívalo.",
    "Sedes / puntos de entrega, clientes, proveedores y gastos se administran desde el menú Administración.",
    "Los gastos (publicidad, pasajes, empaques) se restan de la utilidad neta del panel y del reporte de ventas.",
  ] },
  { id: "productos-web", titulo: "10. Subir productos nuevos a la tienda", roles: ["admin", "almacen"], enlace: "/admin/productos/nuevo", pasos: [
    "Ve a Inventario → Stock de productos y toca + Nuevo producto.",
    "Escribe nombre, marca, categoría, precio, stock, características y garantía. Sube una foto (cuadrada y con fondo claro se ve mejor).",
    "Deja marcado Activo: el producto aparece en la tienda en menos de un minuto. Desmárcalo para ocultarlo sin borrarlo.",
  ], consejo: "Si el producto llega por compra, regístralo primero aquí con stock 0 y luego haz la compra: el stock sube solo." },
  { id: "promociones", titulo: "11. Promociones y destacados", roles: ["admin"], enlace: "/admin/inventario/promociones", pasos: [
    "Ve a Inventario → Promociones y destacados.",
    "Para una oferta escribe el precio rebajado y toca Poner oferta: en la tienda sale el precio anterior tachado y el % de descuento.",
    "Toca Destacar para que el producto salga en el carrusel grande de la portada. Quitar oferta devuelve el precio normal.",
  ] },
  { id: "pedidos-web", titulo: "12. Pedidos de la tienda web", roles: ["admin", "vendedor"], enlace: "/admin/ventas/pedidos-web", pasos: [
    "Cada compra de la web (con cuenta o como invitado) llega aquí como Nuevo y también por WhatsApp con su número W-…",
    "Escribe al cliente, confirma stock y punto de entrega, y marca Confirmado.",
    "Al entregar toca Registrar venta: se abre la venta con los productos cargados. Al guardarla, el stock baja y el pedido queda como vendido.",
  ], consejo: "Los clientes con cuenta ven el estado de su pedido en Mi cuenta de la tienda." },
];

const ROLES: Record<Rol, string> = {
  admin: "Acceso total: ventas de todos, anular y corregir ventas, cambiar precios, compras, reportes, gastos y usuarios.",
  vendedor: "Vender, su caja, sus ventas, reportar errores, clientes y consultar stock y precios.",
  almacen: "Productos, stock, compras, proveedores, kardex y reportes de inventario.",
};

export default async function Manual() {
  const perfil = await obtenerPerfil();
  const visibles = SECCIONES.filter((s) => s.roles.includes(perfil.rol));
  return (
    <div className="max-w-4xl">
      <Encabezado titulo="Manual de usuario" descripcion={`Guía del sistema HansTeck · Vista para: ${NOMBRE_ROL[perfil.rol]}`}>
        <BotonImprimir />
        
      </Encabezado>
      <div className="tarjeta mb-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">Roles del sistema</p>
        <dl className="grid gap-2 text-sm sm:grid-cols-3">
          {(Object.keys(ROLES) as Rol[]).map((r) => (
            <div key={r} className={`rounded-md border p-3 ${r === perfil.rol ? "border-marca bg-marca/5" : "border-slate-200"}`}>
              <dt className="font-semibold text-slate-900">{NOMBRE_ROL[r]}{r === perfil.rol && " (tú)"}</dt><dd className="mt-1 text-slate-600">{ROLES[r]}</dd>
            </div>
          ))}
        </dl>
      </div>
      <nav className="no-print mb-4 flex flex-wrap gap-2 text-xs">
        {visibles.map((s) => <a key={s.id} href={`#${s.id}`} className="rounded-full border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700 hover:border-marca hover:text-marca">{s.titulo.replace(/^\d+\.\s/, "")}</a>)}
      </nav>
      <div className="space-y-4">
        {visibles.map((s) => (
          <section key={s.id} id={s.id} className="tarjeta scroll-mt-20">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">{s.titulo}</h2>
              {s.enlace && <Link href={s.enlace} className="no-print text-xs font-semibold text-marca">Ir a la sección →</Link>}
            </div>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700">{s.pasos.map((p, i) => <li key={i}>{p}</li>)}</ol>
            {s.consejo && <p className="mt-3 rounded-md bg-blue-50 px-3 py-2 text-xs text-blue-900"><b>Consejo:</b> {s.consejo}</p>}
          </section>
        ))}
      </div>
    </div>
  );
}
