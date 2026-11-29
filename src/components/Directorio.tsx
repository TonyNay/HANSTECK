import Link from "next/link";
import { cambiarEstadoContacto, guardarContacto } from "@/app/admin/acciones-gestion";
import { crearClienteServidor } from "@/lib/supabase/server";

type Contacto = { id: number; nombre: string; documento?: string | null; ruc?: string | null; telefono: string | null; email: string | null; direccion: string | null; activo: boolean };

export default async function Directorio({ tabla, editar, buscar }: { tabla: "clientes" | "proveedores"; editar?: string; buscar?: string }) {
  const supabase = await crearClienteServidor();
  const doc = tabla === "clientes" ? "documento" : "ruc";
  let consulta = supabase.from(tabla).select("*").order("activo", { ascending: false }).order("nombre").limit(200);
  if (buscar) consulta = consulta.or(`nombre.ilike.%${buscar.replace(/[%,()]/g, "")}%,${doc}.ilike.%${buscar.replace(/[%,()]/g, "")}%`);
  const { data } = await consulta;
  const lista = (data ?? []) as Contacto[];
  const actual = editar ? lista.find((c) => String(c.id) === editar) : undefined;
  const titulo = tabla === "clientes" ? "Clientes" : "Proveedores";
  const etiquetaDoc = tabla === "clientes" ? "DNI / RUC" : "RUC";
  const guardar = guardarContacto.bind(null, tabla);
  const cambiar = cambiarEstadoContacto.bind(null, tabla);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{titulo}</h1>

      <form action={guardar} key={actual?.id ?? "nuevo"} className="tarjeta grid gap-3 sm:grid-cols-2">
        <p className="font-semibold sm:col-span-2">{actual ? `Editar: ${actual.nombre}` : `Nuevo ${tabla === "clientes" ? "cliente" : "proveedor"}`}</p>
        {actual && <input type="hidden" name="id" value={actual.id} />}
        <input name="nombre" className="input" placeholder="Nombre o razón social *" defaultValue={actual?.nombre} required />
        <input name="documento" className="input" placeholder={etiquetaDoc} defaultValue={(actual?.[doc] as string) ?? ""} />
        <input name="telefono" className="input" placeholder="Celular" inputMode="tel" defaultValue={actual?.telefono ?? ""} />
        <input name="email" type="email" className="input" placeholder="Correo" defaultValue={actual?.email ?? ""} />
        <input name="direccion" className="input sm:col-span-2" placeholder="Dirección / referencia" defaultValue={actual?.direccion ?? ""} />
        <div className="flex gap-2 sm:col-span-2">
          <button className="btn-primario flex-1">{actual ? "Guardar cambios" : "Agregar"}</button>
          {actual && <Link href={`/admin/${tabla}`} className="btn-secundario">Cancelar</Link>}
        </div>
      </form>

      <form className="flex gap-2">
        <input name="q" className="input" placeholder={`Buscar por nombre o ${etiquetaDoc}…`} defaultValue={buscar} />
        <button className="btn-secundario">Buscar</button>
      </form>

      {lista.length === 0 && <p className="tarjeta text-sm text-slate-500">No hay registros.</p>}
      <div className="space-y-2">
        {lista.map((c) => (
          <div key={c.id} className={`tarjeta flex flex-wrap items-center gap-3 p-3 text-sm ${c.activo ? "" : "opacity-50"}`}>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{c.nombre} {!c.activo && <span className="text-xs font-normal">(inactivo)</span>}</p>
              <p className="text-xs text-slate-500">
                {[c[doc] && `${etiquetaDoc}: ${c[doc]}`, c.telefono, c.email, c.direccion].filter(Boolean).join(" · ") || "Sin datos de contacto"}
              </p>
            </div>
            {c.telefono && (
              <a className="text-xs text-green-700 hover:underline" href={`https://wa.me/${c.telefono.replace(/\D/g, "").replace(/^(9\d{8})$/, "51$1")}`} target="_blank">WhatsApp</a>
            )}
            <Link href={`/admin/${tabla}?editar=${c.id}`} className="text-xs text-marca hover:underline">Editar</Link>
            <form action={cambiar}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="activo" value={String(!c.activo)} />
              <button className="text-xs text-slate-500 hover:underline">{c.activo ? "Desactivar" : "Activar"}</button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}
