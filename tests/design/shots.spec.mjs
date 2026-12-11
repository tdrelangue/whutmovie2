import { createHmac } from "node:crypto";
import { test } from "@playwright/test";

// Throwaway: screenshots of every phone and presenter screen for the design pass.
const OUT = process.env.SHOTS_DIR;
const SIZE = { width: Number(process.env.SHOT_W || 375), height: Number(process.env.SHOT_H || 812) };
const presenterKey = (room) => createHmac("sha256", "qpub-local-dev-only").update(`presenter:${room}`).digest().subarray(0, 16).toString("hex");

async function open(context, path, size, playerId) {
  const page = await context.newPage();
  if (playerId) await page.addInitScript((id) => window.localStorage.setItem("qpub_player_id", id), playerId);
  await page.setViewportSize(size);
  await page.goto(path);
  return page;
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${SIZE.width}-${name}.png` });

test("screens", async ({ browser }) => {
  test.setTimeout(180_000);
  const context = await browser.newContext();
  await context.addInitScript(() => window.localStorage.setItem("qpub_lang", "fr"));
  const laptop = await open(context, "/post-credits", { width: 1440, height: 900 });
  // Round 1: MC with long options. Round 2: countdown.
  await laptop.getByRole("button", { name: "+ Round" }).click();
  await laptop.getByRole("button", { name: /Synopsis QCM/ }).click();
  await laptop.getByRole("button", { name: "+ Question" }).click();
  const options = ["Le Seigneur des anneaux : la Communauté de l'anneau", "Harry Potter à l'école des sorciers", "Retour vers le futur", "Pirates des Caraïbes : la Malédiction du Black Pearl"];
  for (const [i, text] of options.entries()) await laptop.getByPlaceholder(`Option ${"ABCD"[i]}…`).fill(text);
  await laptop.getByRole("button", { name: "+ Round" }).click();
  await laptop.getByRole("button", { name: /Compte à rebours/ }).click();
  await laptop.getByRole("button", { name: "+ Question" }).click();
  await laptop.getByRole("button", { name: /Téléphones/ }).click();
  const room = await laptop.locator(".room-chip-code").innerText();

  const entry = await open(context, "/post-credits/play", SIZE);
  await entry.getByLabel("Code de la salle").waitFor();
  await shot(entry, "01-code");
  await entry.close();
  const a = await open(context, `/post-credits/play?r=${room}`, SIZE, "phoneaaaa1111");
  await a.getByLabel("Nom de votre équipe").fill("Les Bières Pression");
  await a.getByRole("button", { name: "Rejoindre" }).click();
  await a.locator(".ph-main").getByText("En attente du lancement…").waitFor();
  const b = await open(context, `/post-credits/play?r=${room}`, SIZE, "phonebbbb2222");
  await b.locator(".ph-main").getByText("Ou rejoignez une équipe").waitFor();
  await shot(b, "02-join");
  await b.getByLabel("Nom de votre équipe").fill("Popcorns");
  await b.getByRole("button", { name: "Rejoindre" }).click();
  await shot(a, "03-lobby");
  const host = await open(context, `/post-credits/host?r=${room}#k=${presenterKey(room)}`, SIZE);
  await host.getByText("prêt").first().waitFor();
  await shot(host, "p1-lobby");
  await host.getByRole("button", { name: /Équipes/ }).click();
  await shot(host, "p2-teams");
  await host.getByRole("button", { name: /^Jeu$/ }).click();
  await laptop.getByRole("button", { name: "Fermer" }).click();
  await laptop.getByRole("button", { name: /Lancer le jeu/ }).click();
  await shot(a, "04-wait-round");
  await laptop.getByRole("button", { name: /Lancer la question/ }).click();
  await a.locator(".ph-choice").first().waitFor();
  await shot(a, "05-mc");
  await shot(host, "p3-question");
  await b.locator(".ph-choice").nth(1).click();
  await a.locator(".ph-main").getByText("Popcorns a raté").waitFor();
  await shot(a, "06-result-other");
  await shot(b, "07-result-mine");
  await shot(host, "p4-reveal");
  await laptop.getByRole("button", { name: /Round suivant/ }).click();
  await laptop.getByRole("button", { name: /^▶ Lancer$/ }).click();
  await a.locator(".ph-buzz").waitFor();
  await shot(a, "08-buzz");
  await a.locator(".ph-buzz").click();
  await b.locator(".ph-main").getByText("a la main").waitFor();
  await shot(a, "09-hand-mine");
  await shot(b, "10-hand-other");
  await shot(host, "p5-judge");
  await laptop.getByRole("button", { name: /CORRECT/ }).click();
  await shot(a, "11-win");
  await laptop.getByRole("button", { name: /Voir les résultats/ }).click();
  await a.locator(".ph-main").getByText("Fin du jeu !").waitFor();
  await shot(a, "12-end");
  await shot(host, "p6-end");
  await context.close();
});
