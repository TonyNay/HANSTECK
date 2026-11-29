# HansTeck · Web y sistema de ventas

Catálogo online con pedido por WhatsApp + panel privado para registrar ventas, stock, compras y gastos.
Stack: **Next.js 15 (TypeScript, Tailwind)** · **Supabase** (base de datos, login y fotos) · **Vercel** (hosting). Todo en planes gratuitos.

## Qué incluye

| Parte | Ruta | Qué hace |
|---|---|---|
| Catálogo público | `/` | Productos con foto, precio, ofertas y stock. Carrito que arma el mensaje y abre WhatsApp. |
| Resumen | `/admin` | Vendido hoy y en el mes, ganancia neta (venta − costo − gastos), stock bajo, más vendidos, ventas por canal. |
| Vender | `/admin/ventas/nueva` | Registrar una venta desde el celular: productos, canal (FB, Marketplace, WhatsApp…), pago (Yape, Plin, efectivo), punto de entrega. Descuenta stock. |
| Ventas | `/admin/ventas` | Historial, marcar pedidos pendientes como entregados, anular (devuelve el stock). |
| Productos | `/admin/productos` | Crear y editar productos con foto, costo y precio; ver margen; ajustar stock. |
| Compras | `/admin/compras` | Mercadería de proveedores: suma stock y recalcula el costo promedio. |
| Gastos | `/admin/gastos` | Publicidad, pasajes, empaques… para saber la ganancia real. |

Sin Supabase configurado, el catálogo se muestra en **modo demostración** con productos de ejemplo.

## Puesta en marcha (unos 20 minutos)

### 1. Supabase
1. Crea una cuenta en https://supabase.com y un proyecto nuevo (región: *South America (São Paulo)*).
2. Ve a **SQL Editor → New query**, pega todo el contenido de [`supabase/schema.sql`](supabase/schema.sql) y presiona **Run**.
3. Ve a **Authentication → Users → Add user → Create new user** y crea un usuario para ti y otro para tu socio (correo + contraseña, marca *Auto Confirm User*).
4. En **Authentication → Sign In / Providers**, desactiva *Allow new users to sign up* para que nadie más pueda registrarse.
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
- Ventas, compras y gastos solo los ven usuarios con login.
- Nunca subas `.env.local` a GitHub (ya está en `.gitignore`).
