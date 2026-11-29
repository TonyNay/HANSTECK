"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabaseConfigurado } from "@/lib/config";
import { crearClienteNavegador } from "@/lib/supabase/client";

// Muestra "Ingresar" o "Mi cuenta" según la sesión del cliente
export default function EnlaceCuenta() {
  const [conSesion, setConSesion] = useState(false);
  useEffect(() => {
    if (!supabaseConfigurado) return;
    const sb = crearClienteNavegador();
    sb.auth.getSession().then(({ data }) => setConSesion(Boolean(data.session))).catch(() => {});
    const { data } = sb.auth.onAuthStateChange((_e, s) => setConSesion(Boolean(s)));
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <Link href={conSesion ? "/cuenta" : "/cuenta/ingresar"} className="flex items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100" aria-label="Mi cuenta">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
      <span className="hidden sm:inline">{conSesion ? "Mi cuenta" : "Ingresar"}</span>
    </Link>
  );
}
