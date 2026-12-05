import { cambiarMiNombre } from "../../acciones-gestion";
import { Aviso, Encabezado } from "@/components/admin/ui";
import { NOMBRE_ROL } from "@/lib/permisos";
import { obtenerPerfil } from "@/lib/sesion";

export default async function MiPerfil({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const perfil = await obtenerPerfil();
  const actual = perfil.nombre && perfil.nombre !== perfil.email ? perfil.nombre : "";

  return (
    <div className="max-w-2xl">
      <Encabezado titulo="Mi perfil" descripcion="Cambia el nombre con el que el sistema te saluda y te identifica en ventas y cajas." />
      {ok && <Aviso tono="verde">Listo, tu nombre se guardó.</Aviso>}
      {error === "1" && <Aviso tono="rojo">Escribe un nombre.</Aviso>}
      {error === "2" && <Aviso tono="rojo">No se pudo guardar. Pide al administrador que ejecute el SQL actualizado (05_perfil.sql).</Aviso>}

      <section className="fondo-marca relative mb-5 overflow-hidden rounded-2xl p-6 text-white">
        <span className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-sky-400/25 blur-3xl" />
        <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">Así te saluda el panel</p>
        <p className="relative mt-1 text-2xl font-bold sm:text-3xl">Hola, {actual || "equipo"}</p>
        <p className="relative mt-1 text-sm text-white/60">{perfil.email} · {NOMBRE_ROL[perfil.rol]}</p>
      </section>

      <form action={cambiarMiNombre} className="tarjeta space-y-4">
        <label className="block">
          <span className="etiqueta">Nombre a mostrar</span>
          <input name="nombre" className="input" defaultValue={actual} maxLength={60} required placeholder="Ej.: Tony, Antony Coral, Jefe…" />
          <span className="mt-1 block text-xs text-slate-500">Escribe lo que quieras que salga después de «Hola,». También aparece en ventas, cajas y reportes.</span>
        </label>
        <button className="btn-degradado">Guardar</button>
      </form>
    </div>
  );
}
