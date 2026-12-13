const plural = new Intl.PluralRules("fr");

/** « 0 arbre », « 1 arbre », « 2 arbres » */
export function formatTreeCount(count: number): string {
  return `${count} ${plural.select(count) === "one" ? "arbre" : "arbres"}`;
}
