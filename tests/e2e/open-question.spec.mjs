import { expect, test } from "@playwright/test";

// Open questions: no choices, hints one at a time, and a wrong try that
// doesn't end the question. First judged by the presenter on a phone, then
// typed by the teams. SHOTS=<folder> also saves a picture of each screen.

const PHONE = { width: 375, height: 812 };
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : null);

async function openPhone(context, path, playerId) {
  const page = await context.newPage();
  if (playerId) await page.addInitScript((id) => window.localStorage.setItem("qpub_player_id", id), playerId);
  await page.setViewportSize(PHONE);
  await page.goto(path);
  return page;
}

async function joinTeam(context, room, teamName, playerId) {
  const phone = await openPhone(context, `/post-credits/play?r=${room}`, playerId);
  await phone.getByLabel("Nom de votre équipe").fill(teamName);
  await phone.getByRole("button", { name: "Rejoindre" }).click();
  await expect(phone.locator(".ph-main").getByText("En attente du lancement…")).toBeVisible();
  return phone;
}

async function addOpenRound(laptop) {
  await laptop.getByRole("button", { name: "+ Round" }).click();
  await laptop.getByRole("button", { name: /Question ouverte/ }).click();
  await laptop.getByRole("button", { name: "+ Question" }).click();
}

async function buildGame(laptop) {
  await addOpenRound(laptop);
  await laptop.getByLabel("Question, affichée en grand").fill("Bellum Stellaris");
  await laptop.getByLabel(/Consigne au-dessus/).fill("Quel film, en latin ?");
  await laptop.getByLabel("Réponse attendue").fill("La Guerre des étoiles");
  await laptop.getByRole("button", { name: "Un indice par mot de la question" }).click();
  await laptop.getByLabel("Indice 1 : texte").fill("guerre");
  await laptop.getByLabel("Indice 2 : texte").fill("des étoiles");
  await shot(laptop, "1-editor");

  await addOpenRound(laptop);
  await laptop.getByRole("button", { name: /En tapant la réponse/ }).click();
  await expect(laptop.getByText("Sans réponse attendue, personne ne peut avoir bon.")).toBeVisible();
  await laptop.getByLabel("Question, affichée en grand").fill("En quelle année est sorti le premier film de la saga où un requin terrorise la plage d'Amity ?");
  await laptop.getByLabel("Réponse attendue").fill("1975");
  await expect(laptop.getByText("Sans réponse attendue, personne ne peut avoir bon.")).toHaveCount(0);
}

test("an open question is judged by the presenter, then one is typed on phones", async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(() => window.localStorage.setItem("qpub_lang", "fr"));
  const laptop = await context.newPage();
  await laptop.setViewportSize({ width: 1440, height: 900 });
  await laptop.goto("/post-credits");
  await buildGame(laptop);

  const token = laptop.waitForResponse(/\/api\/qpub\/room\/token/);
  await laptop.getByRole("button", { name: /Téléphones/ }).click();
  const { room, presenterKey } = await (await token).json();
  const beers = await joinTeam(context, room, "Bières", "beers000phone1");
  const popcorn = await joinTeam(context, room, "Popcorns", "popcorn0phone2");
  const host = await openPhone(context, `/post-credits/host?r=${room}#k=${presenterKey}`);
  await laptop.getByRole("button", { name: "Fermer" }).click();

  // Round 1: out loud, judged on the presenter's phone.
  await host.getByRole("button", { name: /Lancer le jeu/ }).click();
  await expect(host.getByText("La Guerre des étoiles")).toBeVisible();
  await host.getByRole("button", { name: /Lancer la question/ }).click();
  await expect(laptop.locator(".openq-text")).toHaveText("Bellum Stellaris");
  await expect(laptop.getByText("guerre")).toHaveCount(0);
  await beers.getByRole("button", { name: "BUZZ !" }).click();
  await shot(laptop, "2-judge");
  await host.getByRole("button", { name: /Faux, reprendre/ }).click();
  await expect(laptop.locator(".openq-miss")).toContainText("Bières");

  await host.getByRole("button", { name: /Donner l'indice 1\/2/ }).click();
  await expect(laptop.locator(".openq-hint")).toHaveCount(1);
  await expect(popcorn.locator(".ph-open-hint")).toHaveText(/Bellum = guerre/);
  await laptop.getByRole("button", { name: /Donner l'indice 2\/2/ }).click();
  await shot(laptop, "3-hints");
  await shot(host, "4-host");
  await shot(popcorn, "5-buzz-phone");
  await popcorn.getByRole("button", { name: "BUZZ !" }).click();
  await host.getByRole("button", { name: /C'est bon/ }).click();
  await expect(popcorn.locator(".ph-main").getByText("Bonne réponse ! +100")).toBeVisible();
  await expect(laptop.locator(".answer-badge")).toHaveText("La Guerre des étoiles");
  await shot(laptop, "6-result");

  // Round 2: typed. A wrong year opens the field again; the right one wins.
  await host.getByRole("button", { name: /Round suivant/ }).click();
  await host.getByRole("button", { name: /Lancer la question/ }).click();
  await beers.getByLabel("Votre réponse").fill("1976");
  await beers.getByRole("button", { name: "Envoyer" }).click();
  await expect(beers.locator(".ph-miss")).toContainText("« 1976 » : raté");
  await expect(laptop.locator(".openq-miss")).toContainText("1976");
  await shot(beers, "7-typed-phone");
  await shot(laptop, "8-typed");

  // A team without a phone buzzes and types on the laptop.
  await laptop.locator(".buzz-btn", { hasText: "Popcorns" }).click();
  await laptop.getByLabel(/quelle réponse/).fill("1980");
  await shot(laptop, "9-typed-laptop");
  await laptop.keyboard.press("Enter");
  await expect(laptop.locator(".openq-miss")).toHaveCount(2);

  await beers.getByLabel("Votre réponse").fill("1975");
  await beers.keyboard.press("Enter");
  await expect(beers.locator(".ph-main").getByText("Bonne réponse ! +100")).toBeVisible();
  await context.close();
});

test("the preview plays an open question on its own", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("qpub_lang", "fr"));
  await page.goto("/post-credits");
  await buildGame(page);
  await page.locator(".rli").first().click();
  await page.getByRole("button", { name: "Aperçu" }).first().click();
  const stage = page.locator(".preview-overlay-stage");
  await stage.getByRole("button", { name: /Lancer la question/ }).click();
  await stage.getByRole("button", { name: /Donner l'indice 1\/2/ }).dblclick();
  await expect(stage.locator(".openq-hint")).toHaveCount(2);
  await stage.locator(".buzz-btn").first().click();
  await stage.getByRole("button", { name: /C'est bon/ }).click();
  await expect(stage.locator(".answer-badge")).toHaveText("La Guerre des étoiles");
});

test("with the film's card, the question and its hints still show whole", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 680 });
  await page.addInitScript(() => window.localStorage.setItem("qpub_lang", "fr"));
  const film = { tmdbId: 11, title: "La Guerre des étoiles", originalTitle: "Star Wars", year: "1977", thumbUrl: null };
  await page.route("**/api/qpub/films?*", (route) => route.fulfill({ json: { results: [film] } }));
  await page.route("**/api/qpub/films/11?*", (route) => route.fulfill({ json: { film: {
    ...film, runtime: 121, director: "George Lucas", posterUrl: "https://image.tmdb.org/t/p/w500/sw.jpg", sceneUrl: null, trailers: [],
  } } }));
  await page.route(/image\.tmdb\.org/, (route) => route.abort());
  await page.goto("/post-credits");
  await addOpenRound(page);
  await page.getByLabel("Question, affichée en grand").fill("Bellum Stellaris");
  await page.getByRole("button", { name: "Un indice par mot de la question" }).click();
  await page.getByLabel("Indice 1 : texte").fill("guerre");
  await page.getByLabel("Indice 2 : texte").fill("des étoiles");
  await page.getByRole("button", { name: /Trouver le film sur TMDB/ }).click();
  await page.getByRole("textbox", { name: "Titre du film" }).fill("star wars");
  await page.getByRole("button", { name: "Chercher" }).click();
  await page.getByRole("button", { name: /La Guerre.*1977/ }).click();
  await expect(page.getByLabel("Réponse attendue")).toHaveValue("La Guerre des étoiles");

  await page.getByRole("button", { name: "Aperçu" }).first().click();
  const stage = page.locator(".preview-overlay-stage");
  await stage.getByRole("button", { name: /Lancer la question/ }).click();
  await stage.getByRole("button", { name: "Révéler sans buzz" }).click();
  await expect(stage.locator(".film-card")).toBeVisible();
  await shot(page, "m-film");
  const card = stage.locator(".openq-card");
  expect(await card.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
});
