import { describe, expect, it } from "vitest";
import { slugify } from "./slugify";

describe("slugify", () => {
  it("keeps accented letters as plain letters", () => {
    expect(slugify("Les Bronzés font du ski")).toBe("les-bronzes-font-du-ski");
    expect(slugify("La Cité de la peur")).toBe("la-cite-de-la-peur");
  });

  it("spells out ampersands", () => {
    expect(slugify("Mr. & Mrs. Smith")).toBe("mr-and-mrs-smith");
  });

  it("collapses punctuation and spaces", () => {
    expect(slugify("  Astérix & Obélix: Mission Cléopâtre ")).toBe("asterix-and-obelix-mission-cleopatre");
  });
});
