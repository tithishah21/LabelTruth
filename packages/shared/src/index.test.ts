import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { analyzeIngredientText, extractIngredientSection, mergeAiFindings, parseLabel } from "./index.js";

const ids = (findings: { id: string }[]) => findings.map((finding) => finding.id).sort();

describe("analyzeIngredientText", () => {
  it("deduplicates repeated allergen names and ignores common benign ingredients", () => {
    const result = analyzeIngredientText(
      "Ingredients: fish extract, fish, vegetable oil, potato starch, garlic powder, onion powder, acidity regulator"
    );
    assert.equal(result.allergens.length, 1);
    assert.equal(result.unknowns.length, 0);
    assert.equal(result.allergens[0].name, "Fish");
  });

  it("puts every kind of added sugar in the sugars list", () => {
    const result = analyzeIngredientText(
      "Ingredients: added sugar, cane sugar, glucose syrup, invert sugar syrup, honey, jaggery, brown rice syrup, apple juice concentrate, dextrose"
    );
    assert.deepEqual(ids(result.hiddenSugars), [
      "sugar-glucose", "sugar-honey", "sugar-invert", "sugar-jaggery", "sugar-juice-concentrate", "sugar-maltose", "sugar-dextrose", "sugar-sugar",
    ].sort());
    assert.equal(result.unknowns.length, 0);
  });

  it("does not flag negated sugars and allergens", () => {
    const result = analyzeIngredientText("Ingredients: oats, no added sugar, dairy-free chocolate, coconut milk");
    assert.equal(result.hiddenSugars.length, 0);
    assert.equal(result.allergens.length, 0);
  });

  it("reads ingredients inside brackets and bare additive codes", () => {
    const result = analyzeIngredientText(
      "Ingredients: wheat flour, emulsifier (soy lecithin, 471), preservative (211), colour (150d), flavour enhancer (627, 631)"
    );
    const found = ids(result.findings);
    for (const id of ["add-lecithin", "allergen-soy", "add-mono-diglycerides", "add-sodium-benzoate", "add-caramel-colour", "add-ribonucleotides", "allergen-gluten"]) {
      assert.ok(found.includes(id), `expected ${id} in ${found.join(", ")}`);
    }
  });

  it("reads E and INS prefixed codes", () => {
    const result = analyzeIngredientText("Ingredients: water, E211, INS 102, e-129");
    assert.ok(ids(result.additives).includes("add-sodium-benzoate"));
    assert.ok(ids(result.additives).includes("add-tartrazine"));
    assert.ok(ids(result.additives).includes("add-allura-red"));
  });

  it("keeps the longer sugar name instead of counting it twice", () => {
    const result = analyzeIngredientText("Ingredients: high fructose corn syrup, water");
    assert.deepEqual(ids(result.hiddenSugars), ["sugar-hfcs"]);
  });

  it("tolerates OCR typos", () => {
    const result = analyzeIngredientText("Ingredients: maltodextrn, sodium benzoat, carrageenam");
    const found = ids(result.findings);
    assert.ok(found.includes("sugar-maltodextrin"));
    assert.ok(found.includes("add-sodium-benzoate"));
    assert.ok(found.includes("add-carrageenan"));
    assert.ok(result.findings.every((finding) => finding.category === "unknown" || finding.source === "fuzzy"));
  });

  it("parses Contains and May contain statements", () => {
    const result = analyzeIngredientText(
      "Ingredients: whole wheat flour, sugar, cocoa solids. Contains: milk, soy. May contain traces of peanuts and tree nuts."
    );
    const allergenIds = ids(result.allergens);
    assert.ok(allergenIds.includes("allergen-milk"));
    assert.ok(allergenIds.includes("allergen-soy"));
    assert.ok(allergenIds.includes("allergen-peanut-trace"));
    assert.ok(allergenIds.includes("allergen-tree-nut-trace"));
    assert.ok(!result.ingredients.some((ingredient) => /milk|peanut/i.test(ingredient)));
  });

  it("does not treat 'contains 2% or less of' as an allergen statement", () => {
    const parsed = parseLabel("Ingredients: corn, vegetable oil, contains 2% or less of salt, cheese, whey");
    assert.deepEqual(parsed.contains, []);
    assert.ok(parsed.ingredients.includes("whey"));
  });

  it("scores a sugary first ingredient higher", () => {
    const sweet = analyzeIngredientText("Ingredients: sugar, wheat flour, palm oil");
    const plain = analyzeIngredientText("Ingredients: wheat flour, palm oil, salt, sugar");
    assert.ok(sweet.score > plain.score);
  });

  it("flags genuinely unfamiliar ingredients as unknown", () => {
    const result = analyzeIngredientText("Ingredients: rice, salt, zorblex compound");
    assert.deepEqual(result.unknowns.map((finding) => finding.name), ["zorblex compound"]);
  });
});

describe("mergeAiFindings", () => {
  it("replaces resolved unknowns and recalculates the score", () => {
    const base = analyzeIngredientText("Ingredients: rice, zorblex compound, glorp");
    const merged = mergeAiFindings(
      base,
      new Map([
        ["zorblex compound", { name: "Zorblex", category: "additive", severity: "high", summary: "s", whyItMatters: "w", tags: ["preservative"] }],
        ["glorp", null],
      ])
    );
    assert.equal(merged.unknowns.length, 0);
    assert.equal(merged.additives.length, 1);
    assert.equal(merged.additives[0].source, "ai");
    assert.ok(merged.score > base.score);
  });
});

describe("extractIngredientSection", () => {
  it("cuts the ingredient list out of noisy OCR text", () => {
    const raw = `CHOCO CRUNCH 150g\nINGREDIENTS: Refined Wheat Flour (Maida), Sugar, Palm Oil,\nInvert Syrup, Raising Agents (503(ii), 500(ii)), Malto-\ndextrin. Contains: Wheat, Milk.\nNUTRITIONAL INFORMATION per 100g Energy 480 kcal\nManufactured by Foo Ltd`;
    const section = extractIngredientSection(raw);
    assert.match(section, /^Refined Wheat Flour/);
    assert.match(section, /Maltodextrin/);
    assert.match(section, /Contains: Wheat, Milk/);
    assert.doesNotMatch(section, /Energy|Manufactured/);
  });
});
