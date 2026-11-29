"use client";

export default function BotonImprimir() {
  return (
    <div className="no-print mt-6 flex flex-col gap-2 font-sans">
      <button onClick={() => window.print()} className="btn-primario">🖨 Imprimir / Guardar PDF</button>
      <button onClick={() => history.back()} className="btn-secundario">← Volver</button>
    </div>
  );
}
