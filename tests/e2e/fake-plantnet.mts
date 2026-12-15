// Un faux Pl@ntNet pour les tests de bout en bout : aucune requête ne part vers le vrai.
// Lancé par Playwright (playwright.config.ts) : node tests/e2e/fake-plantnet.mts
// Node 26 exécute ce fichier TypeScript tel quel (il retire les types) : pas de compilation.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

const PORT = Number(process.env.FAKE_PLANTNET_PORT ?? 3101);
const IDENTIFY_PATH = "/v2/identify/all"; // le même chemin que le vrai

// La réponse enregistrée du vrai Pl@ntNet (le platane), partagée avec les tests unitaires
const recorded = readFileSync(
  join(
    import.meta.dirname,
    "../../src/server/identification/fixtures/plantnet-success.json",
  ),
  "utf8",
);

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

  // Playwright attend cette réponse pour savoir que le serveur est prêt
  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/plain" }).end("ok");
    return;
  }

  if (req.method !== "POST" || url.pathname !== IDENTIFY_PATH) {
    res.writeHead(404).end();
    return;
  }

  // Aussi exigeant que le vrai : une clé, le français, une photo.
  // La clé est seulement vérifiée, jamais écrite dans les logs.
  if (
    !url.searchParams.get("api-key") ||
    url.searchParams.get("lang") !== "fr"
  ) {
    res.writeHead(400).end("clé ou langue manquante");
    return;
  }

  // Lire le corps, puis le confier à l'API standard Request pour découper le formulaire
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  let photo: FormDataEntryValue | null = null;
  try {
    const form = await new Request(url, {
      method: "POST",
      headers: { "Content-Type": req.headers["content-type"] ?? "" },
      body: Buffer.concat(chunks),
    }).formData();
    photo = form.get("images");
  } catch {
    // Pas un formulaire multipart : photo reste null
  }
  if (!(photo instanceof Blob) || photo.size === 0) {
    res.writeHead(400).end("photo manquante");
    return;
  }

  res.writeHead(200, { "Content-Type": "application/json" }).end(recorded);
});

// Seulement cette machine, pas le réseau de la box
server.listen(PORT, "127.0.0.1", () => {
  console.log(`Faux Pl@ntNet prêt sur http://127.0.0.1:${PORT}`);
});
