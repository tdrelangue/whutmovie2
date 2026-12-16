import { expect, test } from "@playwright/test";

// The account button, the sign-in form and the watchlist buttons. The server
// routes are covered by unit tests; here they're faked so nothing is written.

async function fakeAccount(page, { viewer = null, isRefusing = false } = {}) {
  const site = { viewer, watchlist: [], asked: [] };
  await page.route("**/api/account", (route) => route.fulfill({ json: { viewer: site.viewer, watchlist: site.watchlist } }));
  await page.route("**/api/account/signin", (route) => {
    const { username, password } = route.request().postDataJSON();
    if (password !== "longenough") return route.fulfill({ status: 401, json: { error: "Wrong username or password." } });
    site.viewer = { username, isAdmin: false };
    return route.fulfill({ json: { ok: true } });
  });
  await page.route("**/api/watchlist/*", (route) => {
    site.asked.push(`${route.request().method()} ${route.request().url().split("/").pop()}`);
    return isRefusing ? route.fulfill({ status: 500, json: { error: "Something broke on our side." } }) : route.fulfill({ json: { ok: true } });
  });
  return site;
}

const header = (page) => page.getByRole("banner");
const firstFilm = (page) => page.getByRole("button", { name: /^Watchlist: / }).first();

test("signed out: a film's bookmark leads to the sign-in, then adds the film and comes back", async ({ page }) => {
  const site = await fakeAccount(page);
  await page.goto("/movies?sort=title");
  await expect(header(page).getByRole("link", { name: "Sign in" })).toBeVisible();
  await firstFilm(page).click();
  await expect(page).toHaveURL(/\/signin\?next=%2Fmovies%3Fsort%3Dtitle&add=/);

  await page.getByLabel("Username").fill("ana");
  await page.getByLabel("Password").fill("wrong");
  await page.locator("form").getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong username or password.")).toBeVisible();

  await page.getByLabel("Password").fill("longenough");
  await page.locator("form").getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/movies\?sort=title$/);
  expect(site.asked).toHaveLength(1);
  await expect(firstFilm(page)).toHaveAttribute("aria-pressed", "true");
  await expect(header(page).getByRole("link", { name: "Watchlist, 1 film" })).toBeVisible();
  await expect(header(page).getByRole("link", { name: "Admin" })).toHaveCount(0);
});

test("an admin gets the Admin tag", async ({ page }) => {
  await fakeAccount(page, { viewer: { username: "boss", isAdmin: true } });
  await page.goto("/movies");
  await expect(header(page).getByRole("link", { name: "Admin" })).toHaveAttribute("href", "/admin");
});

test("a refused change is put back and explained", async ({ page }) => {
  await fakeAccount(page, { viewer: { username: "ana", isAdmin: false }, isRefusing: true });
  await page.goto("/movies");
  await firstFilm(page).click();
  await expect(page.getByText("Something broke on our side.")).toBeVisible();
  await expect(firstFilm(page)).toHaveAttribute("aria-pressed", "false");
});

test("the watchlist page asks for an account", async ({ page }) => {
  await fakeAccount(page);
  await page.goto("/watchlist");
  await expect(page).toHaveURL(/\/signin\?next=(%2F|\/)watchlist$/);
});
