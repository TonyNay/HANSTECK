// Fechas en hora de Perú (UTC-5, sin horario de verano)
const OFFSET = "-05:00";

export function hoyLima() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" }); // YYYY-MM-DD
}
export function inicioDia(fecha: string) {
  return `${fecha}T00:00:00${OFFSET}`;
}
export function inicioMes(fecha = hoyLima()) {
  return `${fecha.slice(0, 8)}01`;
}
export function fechaCorta(iso: string) {
  return new Date(iso).toLocaleString("es-PE", { timeZone: "America/Lima", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}
/** Inicio del día siguiente (para filtrar "hasta" inclusive). */
export function finDia(fecha: string) {
  return new Date(new Date(inicioDia(fecha)).getTime() + 86400000).toISOString();
}
