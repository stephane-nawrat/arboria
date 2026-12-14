// Le format commun : ce que tout moteur d'identification rend au reste d'arboria.
// Pl@ntNet aujourd'hui, peut-être un autre demain : le reste du code ne voit que ces types.

/** Une proposition d'espèce, rangée comme la table `species`. */
export type Candidate = {
  gbifId: number; // identifiant mondial de l'espèce (clé de la table species)
  scientificName: string; // ex. « Platanus × hispanica »
  commonName: string | null; // premier nom français, ou null s'il n'y en a pas
  genus: string; // ex. « Platanus »
  family: string; // ex. « Platanaceae »
  score: number; // certitude du moteur, de 0 à 1
};

/** La réponse complète d'un moteur, prête à ranger dans la table `identifications`. */
export type IdentificationResult = {
  source: "plantnet"; // quel moteur a répondu (plus tard : "ai", "own_model")
  modelVersion: string; // version du modèle, pour comparer dans le temps
  candidates: Candidate[]; // 3 au plus, la meilleure en premier
  raw: unknown; // la réponse brute, gardée telle quelle
};

/** Les façons dont une identification peut échouer, chacune avec son message à l'écran. */
export type IdentificationErrorKind =
  | "not_a_plant" // Pl@ntNet ne reconnaît pas de plante (404)
  | "quota_exceeded" // les 500 identifications du jour sont épuisées (429)
  | "unavailable" // Pl@ntNet ne répond pas ou répond une erreur
  | "invalid_response"; // Pl@ntNet répond, mais pas dans la forme attendue

export class IdentificationError extends Error {
  constructor(
    public readonly kind: IdentificationErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "IdentificationError";
  }
}
