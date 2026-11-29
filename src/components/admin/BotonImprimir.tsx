"use client";

export default function BotonImprimir({ texto = "Imprimir / PDF" }: { texto?: string }) {
  return <button onClick={() => window.print()} className="btn-secundario">{texto}</button>;
}
