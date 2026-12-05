"use client";

type Columna = { titulo: string; clave: string; ancho?: number; formato?: "soles" | "numero" };

/** Exporta filas a un Excel real (.xlsx) y ofrece imprimir / guardar como PDF. */
export default function BotonesExportar({ nombre, hoja, columnas, filas }: {
  nombre: string; hoja: string; columnas: Columna[]; filas: Record<string, string | number | null>[];
}) {
  async function excel() {
    const ExcelJS = (await import("exceljs")).default;
    const libro = new ExcelJS.Workbook();
    const ws = libro.addWorksheet(hoja);
    ws.columns = columnas.map((c) => ({ header: c.titulo, key: c.clave, width: c.ancho ?? 18 }));
    filas.forEach((f) => ws.addRow(f));
    ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F62FE" } };
    columnas.forEach((c, i) => {
      if (c.formato === "soles") ws.getColumn(i + 1).numFmt = '"S/" #,##0.00';
    });
    const buffer = await libro.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${nombre}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="no-print flex gap-2">
      <button onClick={excel} className="btn-secundario px-3 py-1.5 text-xs" disabled={filas.length === 0}>⬇ Excel</button>
      <button onClick={() => window.print()} className="btn-secundario px-3 py-1.5 text-xs">🖨 Imprimir / PDF</button>
    </div>
  );
}
