import { expect, test } from "@playwright/test";

// A whole game: the laptop builds two rounds, two phones join as teams and
// answer (an A/B question, then a multiple-choice one), the first answer
// wins, and every screen ends on the same ranking.

const PHONE = { width: 375, height: 812 };

// Tabs of one browser share storage; real phones don't. Each test phone
// gets its own player id before the page reads it.
async function openPage(context, path, viewport, playerId) {
  const page = await context.newPage();
  if (playerId) await page.addInitScript((id) => window.localStorage.setItem("qpub_player_id", id), playerId);
  if (viewport) await page.setViewportSize(viewport);
  await page.goto(path);
  return page;
}

async function buildGame(laptop) {
  await laptop.getByRole("button", { name: "+ Round" }).click();
  await laptop.getByRole("button", { name: "+ Question" }).click();
  await laptop.getByRole("button", { name: "+ Round" }).click();
  await laptop.getByRole("button", { name: /Synopsis QCM/ }).click();
  await laptop.getByRole("button", { name: "+ Question" }).click();
}

async function openRoom(laptop) {
  await laptop.getByRole("button", { name: /Téléphones/ }).click();
  const code = laptop.locator(".room-chip-code");
  await expect(code).toHaveText(/^[A-Z2-9]{5}$/);
  return code.innerText();
}

async function joinTeam(phone, teamName) {
  await phone.getByLabel("Nom de votre équipe").fill(teamName);
  await phone.getByRole("button", { name: "Rejoindre" }).click();
  await expect(phone.locator(".ph-main").getByText("En attente du lancement…")).toBeVisible();
}

test("a laptop and two phones play a full game", async ({ browser }) => {
  const context = await browser.newContext();
  // Same language on every screen, whatever the machine's language.
  await context.addInitScript(() => window.localStorage.setItem("qpub_lang", "fr"));

  const laptop = await openPage(context, "/post-credits", { width: 1440, height: 900 });
  await buildGame(laptop);
  // A team made on the laptop and never named: the first phone takes its place.
  await laptop.getByRole("button", { name: "+ Équipe" }).click();
  const room = await openRoom(laptop);

  const beers = await openPage(context, `/post-credits/play?r=${room}`, PHONE, "beers000phone1");
  await joinTeam(beers, "Bières");
  const popcorn = await openPage(context, `/post-credits/play?r=${room}`, PHONE, "popcorn0phone2");
  await joinTeam(popcorn, "Popcorns");
  await expect(laptop.locator(".room-team")).toHaveCount(2);
  await expect(laptop.locator(".room-team-name")).toHaveText(["Bières", "Popcorns"]);
  await laptop.getByRole("button", { name: "Fermer" }).click();

  // Round 1: A/B question. Popcorns answers first and right; the Bières
  // phone is told who took it.
  await laptop.getByRole("button", { name: /Lancer le jeu/ }).click();
  await laptop.getByRole("button", { name: /Lancer la question/ }).click();
  await popcorn.getByRole("button", { name: /Vrai film/ }).click();
  await expect(popcorn.locator(".ph-main").getByText("Bonne réponse ! +100")).toBeVisible();
  await expect(beers.locator(".ph-main").getByText("Popcorns a trouvé")).toBeVisible();
  await expect(beers.getByRole("button", { name: /Parodie/ })).toHaveCount(0);

  // Round 2: multiple choice. Bières picks A, the right one.
  await laptop.getByRole("button", { name: /Round suivant/ }).click();
  await laptop.getByRole("button", { name: /Lancer la question/ }).click();
  await beers.locator(".ph-choice").first().click();
  await expect(beers.locator(".ph-main").getByText("Bonne réponse ! +100")).toBeVisible();

  await laptop.getByRole("button", { name: /Voir les résultats/ }).click();
  for (const phone of [beers, popcorn]) {
    await expect(phone.locator(".ph-main").getByText("Fin du jeu !")).toBeVisible();
    await expect(phone.locator(".ph-rank-score")).toHaveText(["100", "100"]);
  }

  await context.close();
});

test("a phone with a wrong room code is told so", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("qpub_lang", "fr"));
  await page.setViewportSize(PHONE);
  await page.goto("/post-credits/play?r=ZZZZZ");
  await expect(page.getByText("Salle introuvable")).toBeVisible({ timeout: 30_000 });
});
