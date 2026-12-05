import FormCuenta from "./FormCuenta";

export const metadata = { title: "Ingresar o crear cuenta · HansTeck" };

export default function Ingresar() {
  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-2 md:py-16">
      <div className="hidden flex-col justify-center rounded-2xl bg-navy-oscuro p-10 text-white md:flex">
        <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">Tu cuenta HansTeck</p>
        <h1 className="mt-3 text-3xl font-black leading-tight">Compra más rápido y sigue tus pedidos</h1>
        <ul className="mt-6 space-y-3 text-sm text-white/80">
          <li>✓ Tus datos de entrega se completan solos</li>
          <li>✓ Historial y estado de tus pedidos</li>
          <li>✓ Entérate primero de las ofertas</li>
        </ul>
        <p className="mt-8 text-xs text-white/50">¿Prefieres no registrarte? También puedes comprar como invitado desde el carrito.</p>
      </div>
      <FormCuenta />
    </div>
  );
}
