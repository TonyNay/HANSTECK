export type VentaFila = {
  id: number; fecha: string; canal: string; metodo_pago: string; estado: string; total: number; ganancia: number; unidades: number;
  cliente_nombre: string | null; cliente_telefono: string | null; punto_entrega: string | null; punto_entrega_id: number | null;
  vendedor: string | null; vendedor_nombre: string | null; solicitud_correccion: string | null; motivo_anulacion: string | null;
  reemplaza_venta_id: number | null; notas: string | null;
};
