"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseConfigurado } from "@/lib/config";
import { crearClienteNavegador } from "@/lib/supabase/client";

const traducir = (m: string) =>
  m.includes("Invalid login") ? "Correo o contraseña incorrectos."
  : m.includes("Email not confirmed") ? "Primero confirma tu correo: revisa tu bandeja de entrada (o spam)."
  : m.includes("already registered") ? "Ese correo ya tiene cuenta. Ingresa con tu contraseña."
  : m.includes("Password should be") ? "La contraseña debe tener al menos 6 caracteres."
  : m;

export default function FormCuenta() {
  const router = useRouter();
  const [modo, setModo] = useState<"ingresar" | "registro">("ingresar");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setAviso("");
    if (!supabaseConfigurado) return setError("La tienda está en modo demostración: las cuentas se activan al conectar Supabase.");
    setCargando(true);
    const sb = crearClienteNavegador();
    if (modo === "ingresar") {
      const { error } = await sb.auth.signInWithPassword({ email, password: clave });
      setCargando(false);
      if (error) return setError(traducir(error.message));
      router.push("/cuenta");
      router.refresh();
      return;
    }
    if (!nombre.trim()) { setCargando(false); return setError("Escribe tu nombre."); }
    const { data, error } = await sb.auth.signUp({
      email, password: clave,
      options: { data: { tipo: "cliente", nombre: nombre.trim(), telefono: telefono.trim() }, emailRedirectTo: `${location.origin}/cuenta/confirmar` },
    });
    setCargando(false);
    if (error) return setError(traducir(error.message));
    if (data.session) { router.push("/cuenta"); router.refresh(); return; }
    setAviso(`Te enviamos un correo a ${email}. Ábrelo y toca el enlace para activar tu cuenta.`);
  };

  return (
    <div className="rounded-2xl border border-slate-200 p-6 shadow-sm sm:p-8">
      <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm font-semibold">
        {(["ingresar", "registro"] as const).map((m) => (
          <button key={m} type="button" onClick={() => { setModo(m); setError(""); setAviso(""); }}
            className={`rounded-md py-2 ${modo === m ? "bg-white text-navy shadow-sm" : "text-slate-500"}`}>
            {m === "ingresar" ? "Ingresar" : "Crear cuenta"}
          </button>
        ))}
      </div>
      <form onSubmit={enviar} className="space-y-3">
        {modo === "registro" && (
          <>
            <label className="block"><span className="etiqueta">Nombre y apellido</span><input className="input" value={nombre} onChange={(e) => setNombre(e.target.value)} required autoComplete="name" /></label>
            <label className="block"><span className="etiqueta">Celular (WhatsApp)</span><input className="input" value={telefono} onChange={(e) => setTelefono(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="9XX XXX XXX" /></label>
          </>
        )}
        <label className="block"><span className="etiqueta">Correo</span><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        <label className="block"><span className="etiqueta">Contraseña</span><input className="input" type="password" value={clave} onChange={(e) => setClave(e.target.value)} required minLength={6} autoComplete={modo === "ingresar" ? "current-password" : "new-password"} /></label>
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {aviso && <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{aviso}</p>}
        <button disabled={cargando} className="w-full rounded-md bg-navy py-3 font-semibold text-white transition hover:bg-marca disabled:opacity-60">
          {cargando ? "Un momento…" : modo === "ingresar" ? "Ingresar" : "Crear mi cuenta"}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        ¿Solo quieres comprar? <Link href="/tienda" className="font-semibold text-marca">Compra como invitado</Link>
      </p>
    </div>
  );
}
