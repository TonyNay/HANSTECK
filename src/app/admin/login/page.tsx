"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { problemaSupabase } from "@/lib/config";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const problema = problemaSupabase();
  const [inactivo, setInactivo] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).has("inactivo")) {
      setInactivo(true);
      if (!problema) crearClienteNavegador().auth.signOut();
    }
  }, [problema]);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    setError("");
    const { error } = await crearClienteNavegador().auth.signInWithPassword({ email, password: clave });
    setCargando(false);
    if (error) return setError("Correo o contraseña incorrectos");
    router.replace("/admin");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={entrar} className="tarjeta w-full max-w-sm space-y-4 p-6">
        <div>
          <h1 className="text-2xl font-extrabold text-marca">HansTeck</h1>
          <p className="text-sm text-slate-500">Sistema de ventas</p>
        </div>
        {inactivo && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Tu usuario no está activo en el sistema. Si eres del equipo, pide al administrador que te active. Si eres cliente, entra desde la tienda en Mi cuenta.</p>}
        {problema && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {problema === "sin-configurar" ? "Falta configurar Supabase en Vercel (Settings → Environment Variables)." : problema}
          </p>
        )}
        <input className="input" type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="input" type="password" placeholder="Contraseña" value={clave} onChange={(e) => setClave(e.target.value)} required />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn-primario w-full" disabled={cargando || Boolean(problema)}>{cargando ? "Entrando…" : "Entrar"}</button>
      </form>
    </main>
  );
}
