import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigurado } from "@/lib/config";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { puedeAbrir, type Rol } from "@/lib/permisos";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!supabaseConfigurado && !request.nextUrl.pathname.startsWith("/admin")) return response;
  // Sin configuración válida, todo el panel muestra la pantalla de login con el aviso
  if (!supabaseConfigurado) {
    if (request.nextUrl.pathname.startsWith("/admin/login")) return response;
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    return NextResponse.redirect(url);
  }

  const supabase = createServerClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (lista) => {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          lista.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();
  // En la tienda (/cuenta) solo se refresca la sesión del cliente
  if (!request.nextUrl.pathname.startsWith("/admin")) return response;
  const enLogin = request.nextUrl.pathname.startsWith("/admin/login");
  if (!user && !enLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    return NextResponse.redirect(url);
  }

  // Control de acceso por rol (secciones del panel)
  if (user && !enLogin) {
    const { data: perfil } = await supabase.from("perfiles").select("rol, activo").eq("id", user.id).maybeSingle();
    const { error: errPerfil } = perfil ? { error: null } : await supabase.from("perfiles").select("id").limit(1);
    const sinTabla = errPerfil && (errPerfil.code === "42P01" || errPerfil.code === "PGRST205");
    if (!perfil && !sinTabla) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "?inactivo=1";
      return NextResponse.redirect(url);
    }
    if (perfil && (!perfil.activo || !puedeAbrir(perfil.rol as Rol, request.nextUrl.pathname))) {
      const url = request.nextUrl.clone();
      url.pathname = perfil.activo ? "/admin" : "/admin/login";
      url.search = perfil.activo ? "?sin_permiso=1" : "?inactivo=1";
      if (url.pathname !== request.nextUrl.pathname) return NextResponse.redirect(url);
    }
  }
  return response;
}

export const config = { matcher: ["/admin/:path*", "/cuenta/:path*"] };
