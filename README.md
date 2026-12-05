# HansTeck · Web y sistema de ventas

Catálogo online con pedido por WhatsApp + panel privado para registrar ventas, stock, compras y gastos.
Stack: **Next.js 15 (TypeScript, Tailwind)** · **Supabase** (base de datos, login y fotos) · **Vercel** (hosting). Todo en planes gratuitos.

## Qué incluye

| Parte | Ruta | Qué hace |
|---|---|---|
| Catálogo público | `/` | Productos con foto, precio, ofertas y stock. Carrito que arma el mensaje y abre WhatsApp. |
| Resumen | `/admin` | Vendido hoy y en el mes, ganancia neta, stock bajo, más vendidos, ventas por canal. |
| Vender | `/admin/ventas/nueva` | POS: buscador y lector de código de barras, cliente guardado o nuevo, canal, pago (Yape, Plin, efectivo, tarjeta), punto de entrega. Descuenta stock y genera ticket. |
| Ventas | `/admin/ventas` | Historial, ticket, pendientes por entregar, anular (devuelve stock). |
| Caja | `/admin/caja` | Abrir caja con monto inicial, ingresos/egresos, cierre con sobrante o faltante. |
| Productos | `/admin/productos` | Productos con foto, código de barras, proveedor, costo, margen y **kardex**. |
| Compras | `/admin/compras` | Órdenes a proveedores: "pedido por llegar" o "ya recibido". Al recibir suma stock y recalcula el costo promedio. |
| Clientes / Proveedores | `/admin/clientes`, `/admin/proveedores` | Fichas con DNI/RUC, celular (botón WhatsApp), activar/desactivar. |
| Gastos | `/admin/gastos` | Publicidad, pasajes, empaques… para la ganancia real. |
| Reportes | `/admin/reportes` | Ventas por fechas, inventario valorizado y stock bajo. Exporta a **Excel** y **PDF**. |
| Usuarios | `/admin/usuarios` | Roles: Administrador, Vendedor/Caja y Almacén. Activar/desactivar usuarios. |

Los módulos de caja, kardex, órdenes de compra, clientes, proveedores, roles y reportes se trajeron del sistema GestiónPRO (PHP/MySQL) y se adaptaron a Supabase.

Sin Supabase configurado, el catálogo se muestra en **modo demostración** con productos de ejemplo.

## Puesta en marcha (unos 20 minutos)

### 1. Supabase
1. Crea una cuenta en https://supabase.com y un proyecto nuevo (región: *South America (São Paulo)*).
2. Ve a **SQL Editor → New query** y ejecuta, en este orden (cada uno en una consulta nueva, botón **Run**):
   1. [`supabase/schema.sql`](supabase/schema.sql): tablas base (solo la primera vez, borra datos si se repite)
   2. [`supabase/permisos.sql`](supabase/permisos.sql): permisos de acceso
   3. [`supabase/02_gestionpro.sql`](supabase/02_gestionpro.sql): caja, kardex, clientes, proveedores, roles (no borra datos)
   4. [`supabase/03_formal.sql`](supabase/03_formal.sql): correcciones de ventas, control de precios (solo admin), reportes de recargas y productos (no borra datos)
   5. [`supabase/04_tienda.sql`](supabase/04_tienda.sql): cuentas de clientes, pedidos web (con cuenta o invitado) y seguridad de registros
   6. [`supabase/05_perfil.sql`](supabase/05_perfil.sql): cada usuario puede cambiar su propio nombre

   Atajo: [`supabase/actualizar_hansteck.sql`](supabase/actualizar_hansteck.sql) junta los pasos 2 a 6 en un solo archivo.
3. Ve a **Authentication → Users → Add user → Create new user** y crea un usuario para ti y otro para tu socio (correo + contraseña, marca *Auto Confirm User*).
4. En **Authentication → Sign In / Providers**, deja activado *Allow new users to sign up* (lo usan los clientes de la tienda; quien se registre sin ser cliente entra al sistema **inactivo** hasta que el administrador lo active). En **Authentication → URL Configuration** pon *Site URL* = `https://hansteck.vercel.app` y agrega `https://hansteck.vercel.app/**` y `https://hansteck-git-gestionpro-hans-teck.vercel.app/**` en *Redirect URLs* (para el correo de confirmación).
5. Toca **Connect** (arriba) y copia `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. (La antigua *anon key* también funciona.)

### 2. En tu computadora
```bash
git clone https://github.com/TonyNay/HANSTECK.git
cd HANSTECK
npm install
cp .env.example .env.local   # y completa los 3 valores
npm run dev                  # abre http://localhost:3000
```

### 3. Publicar en Vercel
1. Entra a https://vercel.com con tu cuenta de GitHub → **Add New → Project** → elige `HANSTECK`.
2. En **Environment Variables** agrega las mismas 3 variables de `.env.local`.
3. **Deploy**. Tu web queda en `https://hansteck.vercel.app` (o similar). Cada `git push` vuelve a publicar solo.

### 4. Instalar el panel en el celular
Abre `https://tu-web.vercel.app/admin` en Chrome del celular → menú ⋮ → **Agregar a pantalla de inicio**.

## Estructura
```
supabase/schema.sql        tablas, funciones de stock, seguridad (RLS) y datos iniciales
src/app/page.tsx           catálogo público
src/components/Catalogo.tsx  filtros, carrito y mensaje de WhatsApp
src/app/admin/             panel (login, resumen, ventas, productos, compras, gastos)
src/app/admin/actions.ts   acciones del servidor (guardar, vender, anular…)
src/lib/config.ts          nombre del negocio, WhatsApp, canales y métodos de pago
```

## Seguridad
- El público solo puede **leer** productos activos, categorías y puntos de entrega. El **costo** de los productos no es visible para el público.
- Ventas, compras, caja y gastos solo los ven usuarios con login **y activos**.
- El primer usuario creado es Administrador; los siguientes entran como Vendedor y el admin les cambia el rol en `/admin/usuarios`.
- Los permisos por rol se controlan en el panel (menú, páginas y acciones del servidor). Los costos se ocultan en pantalla a los vendedores.
- Nunca subas `.env.local` a GitHub (ya está en `.gitignore`).
