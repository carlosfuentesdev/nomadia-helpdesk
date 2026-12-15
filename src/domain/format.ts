// A16: todas las fechas se muestran en hora de Madrid, también en el servidor (sin desajustes de hidratación).
const dateTime = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
});
const full = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", dateStyle: "full", timeStyle: "short" });

export const formatDate = (iso: string) => dateTime.format(new Date(iso));
export const formatFullDate = (iso: string) => full.format(new Date(iso));
export const formatPercent = (n: number) => `${Math.round(n * 100)} %`;
