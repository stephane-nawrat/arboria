const plural = new Intl.PluralRules("fr");

/** « 0 arbre », « 1 arbre », « 2 arbres » */
export function formatTreeCount(count: number): string {
  return `${count} ${plural.select(count) === "one" ? "arbre" : "arbres"}`;
}

// Fuseau fixé : le serveur (VPS) est souvent en UTC ; un arbre documenté à 0 h 30 à Aix
// serait sinon daté de la veille.
const longDate = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeZone: "Europe/Paris",
});

/** « 15 décembre 2026 », à l'heure de la Provence. */
export function formatDate(date: Date): string {
  return longDate.format(date);
}

// 5 décimales : environ 1 m, la précision d'un bon GPS
const coordinate = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 5,
  maximumFractionDigits: 5,
});

/** « 43,44190° N · 5,46590° E » : latitude puis longitude, comme sur une carte. */
export function formatPosition(latitude: number, longitude: number): string {
  const lat = `${coordinate.format(Math.abs(latitude))}° ${latitude >= 0 ? "N" : "S"}`;
  const lon = `${coordinate.format(Math.abs(longitude))}° ${longitude >= 0 ? "E" : "O"}`;
  return `${lat} · ${lon}`;
}
