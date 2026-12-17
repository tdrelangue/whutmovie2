import { expect, test } from "@playwright/test";

// Rounds of saved games added to the game being made, then saved as one.

const save = (id, name, roundNames, team = "Équipe du fichier") => ({
  id, name, savedAt: "2026-12-01T20:00:00Z",
  data: {
    teams: [{ name: team, color: "#FFE600" }], drinkingMode: true,
    rounds: roundNames.map((round) => ({ type: "synopsis", name: round, intro: "", questions: [{ text: `Question de ${round}`, answer: "a", points: 100 }] })),
  },
});
const readSaves = (page) => page.evaluate(() => JSON.parse(window.localStorage.getItem("qpub_saves")));

test.beforeEach(async ({ page }) => {
  await page.addInitScript((saves) => {
    window.localStorage.setItem("qpub_lang", "fr");
    if (!window.localStorage.getItem("qpub_saves")) window.localStorage.setItem("qpub_saves", JSON.stringify(saves));
  }, [save("s1", "Soirée une", ["Alpha", "Beta"]), save("s2", "Soirée deux", ["Gamma"])]);
});

test("two saved games join the current one, which is saved with every question", async ({ page }) => {
  await page.goto("/post-credits");
  await page.getByRole("button", { name: "+ Équipe" }).click();
  await page.getByRole("button", { name: "+ Round" }).click();
  await page.getByRole("button", { name: "+ Partie" }).click();

  const dialog = page.getByRole("dialog");
  const row = (name) => dialog.locator(".save-row", { hasText: name });
  await row("Soirée une").getByRole("button", { name: "+ Ajouter" }).dblclick();
  await expect(row("Soirée une").getByRole("button", { name: "✓ Ajouté" })).toBeDisabled();
  await row("Soirée deux").getByRole("button", { name: "+ Ajouter" }).click();
  await expect(dialog.getByRole("status")).toContainText("3 rounds ajoutés · 4 rounds");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/merge.png` });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /💾 Sauvegarder/ }).click();
  await page.getByPlaceholder(/Nom de la sauvegarde/).fill("Fusion");
  await page.getByRole("dialog").getByRole("button", { name: /Sauvegarder/ }).click();
  await expect(page.getByRole("button", { name: /Sauvegardé/ })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/merged.png` });

  const saves = await readSaves(page);
  expect(saves.map((s) => s.name)).toEqual(["Soirée une", "Soirée deux", "Fusion"]);
  const { data } = saves[2];
  expect(data.rounds.slice(1).map((r) => [r.name, r.questions[0].text])).toEqual([
    ["Alpha", "Question de Alpha"], ["Beta", "Question de Beta"], ["Gamma", "Question de Gamma"],
  ]);
  // The game being made keeps its own teams and settings.
  expect(data.teams.map((team) => team.name)).toEqual(["Équipe 1"]);
  expect(data.drinkingMode).toBe(false);
  expect(saves[0].data.rounds).toHaveLength(2);
});

test("a full browser storage is said, never shown as saved", async ({ page }) => {
  await page.goto("/post-credits");
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("QuotaExceededError"); }; });
  const messages = [];
  page.on("dialog", (dialog) => { messages.push(dialog.message()); dialog.accept(); });
  await page.getByRole("button", { name: /💾 Sauvegarder/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Sauvegarder/ }).click();
  await expect.poll(() => messages.length).toBe(1);
  await expect(page.getByRole("button", { name: /Sauvegardé/ })).toHaveCount(0);
});

test("a game on the account is added too, and a failure is explained", async ({ page }) => {
  let isDown = true;
  await page.route("**/api/qpub/saves", (route) => route.fulfill({ json: { saves: [{ id: "cacc1", name: "Du compte", updatedAt: "2026-12-01T20:00:00Z" }] } }));
  await page.route("**/api/qpub/saves/cacc1", (route) => (isDown
    ? route.fulfill({ status: 503, json: { error: "Sauvegarde en ligne indisponible, réessayez." } })
    : route.fulfill({ json: { save: { id: "cacc1", ...save("x", "Du compte", ["Delta"]) } } })));
  await page.goto("/post-credits");
  await page.getByRole("button", { name: "+ Partie" }).click();
  const row = page.locator(".account-saves .save-row");
  await row.getByRole("button", { name: "+ Ajouter" }).click();
  await expect(page.locator(".account-saves").getByRole("alert")).toContainText("indisponible");
  isDown = false;
  await row.getByRole("button", { name: "+ Ajouter" }).click();
  await expect(row.getByRole("button", { name: "✓ Ajouté" })).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("status")).toContainText("1 round ajouté · 1 round");
});
