import BotonesExportar from "@/components/BotonesExportar";
import { Campo, Encabezado, Filtros, FilaVacia, TablaContenedor } from "@/components/admin/ui";
import { fechaCorta, finDia, hoyLima, inicioDia, inicioMes } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";

type Mov = { id: number; fecha: string; tipo: string; cantidad: number; stock_anterior: number; stock_nuevo: number; referencia: string | null; usuario: string | null; productos: { nombre: string } | null };
const TIPOS = ["inicial", "compra", "venta", "devolucion", "ajuste"];

export default async function Kardex({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string; producto?: string; tipo?: string }> }) {
  const f = await searchParams;
  const hoy = hoyLima();
  const desde = f.desde || inicioMes(hoy);
  const hasta = f.hasta || hoy;
  const supabase = await crearClienteServidor();
  let q = supabase.from("movimientos_inventario").select("id, fecha, tipo, cantidad, stock_anterior, stock_nuevo, referencia, usuario, productos(nombre)")
    .gte("fecha", inicioDia(desde)).lt("fecha", finDia(hasta)).order("fecha", { ascending: false }).limit(1000);
  if (f.producto) q = q.eq("producto_id", Number(f.producto));
  if (f.tipo) q = q.eq("tipo", f.tipo);
  const [{ data }, { data: prods }, { data: perfiles }] = await Promise.all([
    q, supabase.from("productos").select("id, nombre").order("nombre"), supabase.from("perfiles").select("id, nombre"),
  ]);
  const movs = (data ?? []) as unknown as Mov[];
  const nombre = (id: string | null) => (perfiles ?? []).find((p) => p.id === id)?.nombre ?? "Sistema";
  const entradas = movs.filter((m) => m.cantidad > 0).reduce((s, m) => s + m.cantidad, 0);
  const salidas = movs.filter((m) => m.cantidad < 0).reduce((s, m) => s - m.cantidad, 0);

  return (
    <div>
      <Encabezado titulo="Kardex de inventario" descripcion="Todos los movimientos de stock: entradas por compra, salidas por venta, devoluciones y ajustes." />
      <Filtros limpiar="/admin/inventario/kardex">
        <Campo label="Desde"><input type="date" name="desde" defaultValue={desde} className="input" /></Campo>
        <Campo label="Hasta"><input type="date" name="hasta" defaultValue={hasta} className="input" /></Campo>
        <Campo label="Producto"><select name="producto" defaultValue={f.producto ?? ""} className="input"><option value="">Todos</option>{(prods ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></Campo>
        <Campo label="Tipo"><select name="tipo" defaultValue={f.tipo ?? ""} className="input capitalize"><option value="">Todos</option>{TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}</select></Campo>
      </Filtros>
      <TablaContenedor pie={<div className="flex flex-wrap items-center justify-between gap-2"><span>{movs.length} movimiento(s) · Entradas: <b>+{entradas}</b> · Salidas: <b>−{salidas}</b></span>
        <BotonesExportar nombre={`kardex_${desde}_${hasta}`} hoja="Kardex" columnas={[{ titulo: "Fecha", clave: "fecha", ancho: 20 }, { titulo: "Producto", clave: "producto", ancho: 30 }, { titulo: "Tipo", clave: "tipo" }, { titulo: "Cantidad", clave: "cant", ancho: 10 }, { titulo: "Stock antes", clave: "antes", ancho: 12 }, { titulo: "Stock después", clave: "despues", ancho: 12 }, { titulo: "Referencia", clave: "ref", ancho: 22 }, { titulo: "Usuario", clave: "usuario" }]}
          filas={movs.map((m) => ({ fecha: fechaCorta(m.fecha), producto: m.productos?.nombre ?? "", tipo: m.tipo, cant: m.cantidad, antes: m.stock_anterior, despues: m.stock_nuevo, ref: m.referencia, usuario: nombre(m.usuario) }))} /></div>}>
        <table className="tabla">
          <thead><tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th className="text-right">Entrada</th><th className="text-right">Salida</th><th className="text-right">Saldo</th><th>Referencia</th><th>Usuario</th></tr></thead>
          <tbody>
            {movs.length === 0 && <FilaVacia columnas={8} />}
            {movs.map((m) => (
              <tr key={m.id}>
                <td>{fechaCorta(m.fecha)}</td><td className="font-medium text-slate-900">{m.productos?.nombre}</td><td className="capitalize">{m.tipo}</td>
                <td className="text-right text-emerald-600">{m.cantidad > 0 ? `+${m.cantidad}` : ""}</td>
                <td className="text-right text-red-600">{m.cantidad < 0 ? m.cantidad : ""}</td>
                <td className="text-right font-semibold">{m.stock_nuevo}</td>
                <td className="text-slate-500">{m.referencia ?? "—"}</td><td>{nombre(m.usuario)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaContenedor>
    </div>
  );
}
