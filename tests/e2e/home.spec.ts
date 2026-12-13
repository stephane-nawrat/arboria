import { expect, test } from "@playwright/test";

test("la page d'accueil affiche le titre et le nombre d'arbres", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "arboria" }),
  ).toBeVisible();
  await expect(page.getByText(/^\d+ arbres? sur la carte$/)).toBeVisible();
});
