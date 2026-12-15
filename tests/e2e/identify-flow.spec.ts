import { expect, test } from "@playwright/test";
import sharp from "sharp";

// Le parcours entier, comme sur le téléphone : photo + GPS → proposition → confirmation
// → fiche → point sur la carte. Pl@ntNet est le faux (tests/e2e/fake-plantnet.mts).

// Le cours Mirabeau, à Aix : une position précise, que l'on retrouvera sur la fiche
const POSITION = { latitude: 43.5263, longitude: 5.4454, accuracy: 10 };

test.use({ geolocation: POSITION, permissions: ["geolocation"] });

/** Une photo fabriquée en mémoire : pas de fichier binaire dans le dépôt. */
function makePhoto(): Promise<Buffer> {
  return sharp({
    create: { width: 1200, height: 900, channels: 3, background: "#3c9a4c" },
  })
    .jpeg()
    .toBuffer();
}

test("une photo devient une fiche, puis un point sur la carte", async ({
  page,
}) => {
  // 1. La photo : le bouton ouvre le sélecteur de fichier, on lui donne la photo
  await page.goto("/identify");
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Photographier une feuille" }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: "feuille.jpg",
    mimeType: "image/jpeg",
    buffer: await makePhoto(),
  });

  // 2. La proposition du (faux) Pl@ntNet, puis la confirmation
  await expect(page.getByText("Pl@ntNet propose :")).toBeVisible();
  // exact : le nom figure aussi dans le bouton « Confirmer : … »
  await expect(
    page.getByText("Platane à feuilles d'Érable", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /^Confirmer : Platane à feuilles d'Érable/ })
    .click();

  // 3. La fiche créée : on lit SON code, c'est lui qu'on suivra ensuite
  await expect(page.getByText("Fiche créée")).toBeVisible();
  const code = (await page.getByText(/^ARB-\d{4,}$/).textContent())?.trim();
  expect(code).toMatch(/^ARB-\d{4,}$/);

  // 4. La fiche : l'espèce, et la position exacte (le GPS a traversé tout le parcours)
  await page.getByRole("link", { name: "Voir la fiche" }).click();
  await expect(page).toHaveURL(`/trees/${code}`);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Platane à feuilles d'Érable",
    }),
  ).toBeVisible();
  await expect(page.getByText("43,52630° N · 5,44540° E")).toBeVisible();

  // 5. La carte : le point de CET arbre (data-code), puis sa bulle et son lien.
  // D'autres arbres peuvent être au même endroit : on envoie le clic à ce point précis.
  await page.goto("/map");
  const marker = page.locator(`path[data-code="${code}"]`);
  await expect(marker).toHaveCount(1);
  await marker.dispatchEvent("click");
  const popupLink = page
    .locator(".leaflet-popup")
    .getByRole("link", { name: code });
  await expect(popupLink).toBeVisible();
  await expect(popupLink).toHaveAttribute("href", `/trees/${code}`);
});
