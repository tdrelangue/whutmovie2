import { expect, test } from "@playwright/test";

// The film card of an answer: picked on TMDB (faked here), shown only once
// the answer is revealed.

const FILM = {
  tmdbId: 14160, title: "Là-haut", originalTitle: "Up", year: "2009", runtime: 96, director: "Pete Docter",
  posterUrl: "https://image.tmdb.org/t/p/w500/up.jpg", sceneUrl: "https://image.tmdb.org/t/p/w780/up.jpg",
  trailers: [
    { link: "https://www.youtube.com/watch?v=aaaaaaaaaaa", name: "Bande-annonce VF", language: "fr" },
    { link: "https://www.youtube.com/watch?v=bbbbbbbbbbb", name: "Trailer", language: "en" },
  ],
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("qpub_lang", "fr"));
  await page.route(/image\.tmdb\.org|youtube/, (route) => route.abort());
  await page.route("**/api/qpub/films?*", (route) =>
    route.fulfill({ json: { results: [{ tmdbId: 14160, title: "Là-haut", originalTitle: "Up", year: "2009", thumbUrl: null }] } }));
  await page.goto("/post-credits");
  await page.getByRole("button", { name: "+ Round" }).click();
  await page.getByRole("button", { name: "+ Question" }).click();
  await page.getByPlaceholder("Synopsis du film…").fill("Un veuf s'envole avec sa maison.");
});

async function searchFilm(page) {
  await page.getByRole("button", { name: /Trouver le film sur TMDB/ }).click();
  await page.getByLabel("Titre du film").fill("là-haut");
  await page.getByRole("button", { name: "Chercher" }).click();
  await page.getByRole("button", { name: /Là-haut.*2009/ }).click();
}

test("a film found on TMDB fills the trailer and shows only with the answer", async ({ page }) => {
  await page.route("**/api/qpub/films/14160?*", (route) => route.fulfill({ json: { film: FILM } }));
  await searchFilm(page);

  await expect(page.getByLabel("Bande-annonce montrée")).toHaveValue(FILM.trailers[0].link);
  await expect(page.getByLabel(/Bande-annonce.*lien YouTube/)).toHaveValue(FILM.trailers[0].link);
  await page.getByLabel("Bande-annonce montrée").selectOption(FILM.trailers[1].link);
  await page.getByLabel("Image montrée").selectOption("scene");

  await page.getByRole("button", { name: "Aperçu" }).first().click();
  const stage = page.locator(".preview-overlay-stage");
  await stage.getByRole("button", { name: /Lancer la question/ }).click();
  await expect(stage.getByText("Un veuf s'envole")).toBeVisible();
  await expect(stage.getByText("Là-haut")).toHaveCount(0);

  await stage.getByRole("button", { name: "Révéler sans buzz" }).click();
  await expect(stage.getByText("Là-haut")).toBeVisible();
  await expect(stage.getByText("2009 · Pete Docter · 96 min")).toBeVisible();
  await expect(stage.locator(".film-card-image")).toHaveAttribute("src", FILM.sceneUrl);
  await expect(stage.locator(".answer-trailer")).toBeVisible();
});

test("when TMDB fails, the error shows by the search and the list stays", async ({ page }) => {
  await page.route("**/api/qpub/films/14160?*", (route) =>
    route.fulfill({ status: 502, json: { error: "TMDB est indisponible, réessayez." } }));
  await searchFilm(page);
  await expect(page.getByRole("alert").filter({ hasText: "TMDB est indisponible" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Là-haut.*2009/ })).toBeEnabled();
});
