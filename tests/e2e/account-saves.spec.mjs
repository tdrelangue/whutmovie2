import { expect, test } from "@playwright/test";

// Account saves on the laptop. The server routes are covered by unit tests;
// here the API is faked so no database is needed.

const GAME = { teams: [{ name: "Les Cinéphiles", color: "#FFE600" }], rounds: [{ type: "synopsis", name: "Round compte", intro: "", questions: [] }] };

// The game follows the device language: these tests read the French screens.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("qpub_lang", "fr"));
});

async function fakeAccount(page) {
  const saves = [{ id: "cacc0000000001", name: "Partie du compte", createdAt: "2026-12-01T20:00:00Z", updatedAt: "2026-12-01T20:00:00Z" }];
  const posted = [];
  await page.route("**/api/qpub/saves", async (route) => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON();
      posted.push(body);
      saves.unshift({ id: `cnew${String(posted.length).padStart(10, "0")}`, name: body.name, createdAt: "2026-12-11T20:00:00Z", updatedAt: "2026-12-11T20:00:00Z" });
      return route.fulfill({ status: 201, json: { save: saves[0] } });
    }
    return route.fulfill({ json: { saves } });
  });
  await page.route("**/api/qpub/saves/cacc0000000001", (route) =>
    route.fulfill({ json: { save: { ...saves.at(-1), data: GAME } } }));
  return posted;
}

test("without an admin session the game shows no account and no sign-in", async ({ page }) => {
  await page.goto("/post-credits");
  await page.getByRole("button", { name: /Sauvegardes/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("Sur mon compte")).toHaveCount(0);
  await expect(page.getByRole("dialog").getByText(/connexion|se connecter|sign in/i)).toHaveCount(0);
});

test("a signed-in admin saves to the account and loads from it", async ({ page }) => {
  const posted = await fakeAccount(page);
  await page.goto("/post-credits");
  await page.getByRole("button", { name: "+ Round" }).click();

  await page.getByRole("button", { name: /💾 Sauvegarder/ }).click();
  await expect(page.getByLabel(/Aussi sur mon compte/)).toBeChecked();
  await page.getByRole("dialog").getByRole("button", { name: /Sauvegarder/ }).click();
  await expect(page.getByRole("button", { name: /Sauvegardé/ })).toBeVisible();
  expect(posted).toHaveLength(1);
  expect(posted[0].data.rounds).toHaveLength(1);

  await page.getByRole("button", { name: /📂 Sauvegardes/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Sur mon compte")).toBeVisible();
  await expect(dialog.getByText("Dans ce navigateur")).toBeVisible();
  const accountRow = dialog.locator(".account-saves .save-row", { hasText: "Partie du compte" });
  await accountRow.getByRole("button", { name: "Charger" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Les Cinéphiles").first()).toBeVisible();
});
