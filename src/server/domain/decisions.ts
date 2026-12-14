import "server-only";

import { db } from "@/server/repository/db";
import { findConfirmableSpecies } from "@/server/repository/identifications";
import { type CreatedTree, createTree } from "@/server/repository/trees";
import { findVisit, recordDecision } from "@/server/repository/visits";

/** Ta réponse à l'écran « résultat ». V1 : confirmer, ou « je ne sais pas ». */
export type Answer = "accepted" | "unknown";

/** Ce que le téléphone envoie : aucun nom d'espèce, seulement le choix. */
export type NewDecision = {
  ownerId: string;
  visitId: string;
  answer: Answer;
};

/**
 * La visite n'existe pas, ou elle n'est pas à toi : même erreur dans les deux cas,
 * pour ne rien apprendre à un inconnu sur les visites des autres.
 */
export class VisitNotFoundError extends Error {
  constructor() {
    super("Visite introuvable");
    this.name = "VisitNotFoundError";
  }
}

/** On veut confirmer, mais aucun avis réussi n'a proposé d'espèce (Pl@ntNet en panne). */
export class NothingToConfirmError extends Error {
  constructor() {
    super("Aucune espèce à confirmer pour cette visite");
    this.name = "NothingToConfirmError";
  }
}

/**
 * Le moment de la réponse : créer l'arbre et enregistrer la décision, tout ou rien.
 * Un double envoi échoue à recordDecision : son arbre est annulé avec la transaction.
 */
export async function decide(decision: NewDecision): Promise<CreatedTree> {
  return db.transaction(async (tx) => {
    // 1. La visite existe et elle est à toi
    const visit = await findVisit(decision.visitId, tx);
    if (!visit || visit.ownerId !== decision.ownerId) {
      throw new VisitNotFoundError();
    }

    // 2. L'espèce est relue dans la base, jamais reçue du téléphone
    let speciesGbifId: number | null = null;
    if (decision.answer === "accepted") {
      speciesGbifId = await findConfirmableSpecies(visit.id, tx);
      if (speciesGbifId === null) throw new NothingToConfirmError();
    }

    // 3. L'arbre, à la position de la visite (V1 : toujours un nouvel arbre)
    const tree = await createTree(
      {
        ownerId: decision.ownerId,
        longitude: visit.longitude,
        latitude: visit.latitude,
        speciesGbifId,
      },
      tx,
    );

    // 4. La décision ; si la visite est déjà décidée, l'erreur annule aussi l'arbre
    await recordDecision(
      visit.id,
      speciesGbifId === null
        ? { decision: "unknown", treeId: tree.id }
        : {
            decision: "accepted",
            confirmedSpeciesGbifId: speciesGbifId,
            treeId: tree.id,
          },
      tx,
    );

    return tree;
  });
}
