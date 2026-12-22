import { ADDITIVE_CLASS_WORDS, BENIGN_INGREDIENTS, LEXICON, type LexiconEntry } from "./lexicon.js";

export { LEXICON, BENIGN_INGREDIENTS } from "./lexicon.js";
export type { LexiconEntry } from "./lexicon.js";

export type RatingLevel = "green" | "yellow" | "red";

export type FindingCategory =
  | "additive"
  | "hidden-sugar"
  | "allergen"
  | "ultra-processed"
  | "unknown";

export type FindingSeverity = "low" | "medium" | "high";

/** Where a finding came from: the built-in rules, a fuzzy (typo-tolerant) rule match, or the AI. */
export type FindingSource = "rules" | "fuzzy" | "ai";

export interface IngredientFinding {
  id: string;
  name: string;
  matchedTerm: string;
  category: FindingCategory;
  severity: FindingSeverity;
  summary: string;
  whyItMatters: string;
  tags: string[];
  source?: FindingSource;
}

export interface ScanAnalysis {
  normalizedText: string;
  ingredients: string[];
  findings: IngredientFinding[];
  hiddenSugars: IngredientFinding[];
  allergens: IngredientFinding[];
  additives: IngredientFinding[];
  ultraProcessedMarkers: IngredientFinding[];
  unknowns: IngredientFinding[];
  score: number;
  rating: RatingLevel;
  verdict: string;
  quickTake: string;
  /** Allergens named in a "Contains:" statement. */
  declaredAllergens?: string[];
  /** Items named in a "May contain:" / "traces of" statement. */
  mayContain?: string[];
}

export interface ParsedLabel {
  ingredients: string[];
  contains: string[];
  mayContain: string[];
}

// ------------------------------------------------------------------ public API

export function analyzeIngredientText(input: string): ScanAnalysis {
  const normalizedText = normalizeWhitespace(input);
  const parsed = parseLabel(normalizedText);

  const findings: IngredientFinding[] = [];
  const unknowns: IngredientFinding[] = [];

  parsed.ingredients.forEach((ingredient) => {
    const matches = matchText(ingredient);
    for (const match of matches) {
      findings.push(toFinding(match.entry, ingredient, match.fuzzy ? "fuzzy" : "rules"));
    }
    for (const piece of findUnknownPieces(ingredient, matches)) {
      unknowns.push(makeUnknown(piece));
    }
  });

  for (const item of parsed.contains) {
    for (const match of matchText(item).filter((m) => m.entry.category === "allergen")) {
      findings.push({ ...toFinding(match.entry, item, "rules"), tags: [...match.entry.tags, "declared"] });
    }
  }

  for (const item of parsed.mayContain) {
    for (const match of matchText(item).filter((m) => m.entry.category === "allergen")) {
      findings.push({
        ...toFinding(match.entry, item, "rules"),
        id: `${match.entry.id}-trace`,
        name: `${match.entry.name} (may contain)`,
        severity: "low",
        summary: `May contain traces of ${match.entry.name.toLowerCase()} from shared equipment.`,
        whyItMatters: "Not an ingredient, but a warning about cross-contamination. It matters if you have a severe allergy.",
        tags: ["allergen", "may contain"],
      });
    }
  }

  return buildAnalysis({
    normalizedText,
    ingredients: parsed.ingredients,
    findings: [...dedupeFindings(findings), ...dedupeFindings(unknowns).slice(0, 12)],
    declaredAllergens: parsed.contains,
    mayContain: parsed.mayContain,
  });
}

/**
 * Merge AI classifications into a rules-based analysis.
 * `resolved` maps an unknown ingredient (as it appears in `matchedTerm`) to the AI's verdict;
 * `null` means the AI judged it an ordinary food, so the unknown flag is dropped.
 * Score, rating and verdict are recalculated.
 */
export function mergeAiFindings(
  analysis: ScanAnalysis,
  resolved: Map<string, Omit<IngredientFinding, "id" | "matchedTerm" | "source"> | null>
): ScanAnalysis {
  const known = analysis.findings.filter((finding) => finding.category !== "unknown");
  const keptUnknowns: IngredientFinding[] = [];
  const aiFindings: IngredientFinding[] = [];

  for (const unknown of analysis.unknowns) {
    const key = normalizeForMatch(unknown.matchedTerm);
    if (!resolved.has(key)) {
      keptUnknowns.push(unknown);
      continue;
    }
    const verdict = resolved.get(key);
    if (!verdict) continue; // AI says ordinary food
    aiFindings.push({
      ...verdict,
      id: `ai-${key.replace(/\s+/g, "-")}`,
      matchedTerm: unknown.matchedTerm,
      source: "ai",
      tags: Array.from(new Set([...verdict.tags, "AI-classified"])),
    });
  }

  return buildAnalysis({
    normalizedText: analysis.normalizedText,
    ingredients: analysis.ingredients,
    findings: [...known, ...aiFindings, ...keptUnknowns],
    declaredAllergens: analysis.declaredAllergens,
    mayContain: analysis.mayContain,
  });
}

/**
 * Pull the ingredient section out of raw OCR text (which usually also contains
 * nutrition tables, addresses and so on). Keeps "Contains" / "May contain" lines.
 */
export function extractIngredientSection(rawText: string): string {
  const text = rawText
    .replace(/[|¦]/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\r/g, "")
    // OCR often splits words over lines with a hyphen: "malto-\ndextrin"
    .replace(/([a-z])-\n([a-z])/gi, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "";

  const start = text.search(/\b(?:ingred[il1i]ents?|ingr[eé]dients?|composition)\b\s*[:;.\-]?/i);
  let section = start >= 0 ? text.slice(start).replace(/^\S+\s*[:;.\-]?\s*/, "") : text;

  const stop = section.search(
    /\b(?:nutrition(?:al)?\s+(?:information|facts|value)|nutrition facts|typical values|per 100\s?g|energy\s*\(?kcal|directions(?: for use)?|instructions|storage(?: instructions)?|store in|keep in a cool|best before|use by|exp(?:iry)?\.? date|mfg\.? date|net\s*(?:wt|weight|qty|quantity)|manufactured by|mfd\.? by|marketed by|packed by|imported by|customer care|consumer care|fssai|lic\.? no|batch no|for complaints|serving suggestion)\b/i
  );
  if (stop > 0) section = section.slice(0, stop);

  return section.replace(/\s+/g, " ").replace(/[\s,;:]+$/, "").trim();
}

/** Split label text into ingredients and allergen statements. */
export function parseLabel(text: string): ParsedLabel {
  let body = text.replace(/^.*?\b(?:ingredients?|ingr[eé]dients?)\b\s*[:;\-.]?\s*/i, "");

  const mayContain: string[] = [];
  const contains: string[] = [];

  const collectMayContain = (_full: string, list: string) => {
    mayContain.push(...splitList(list));
    return " ";
  };
  // "Made in a facility that also processes peanuts and tree nuts."
  body = body.replace(
    /\b(?:produced|processed|manufactured|made|packed)\b[^.]*?\b(?:facility|factory|equipment|line|premises|plant)\b[^.]*?\b(?:handles?|process(?:es)?|uses?|contains?)\b\s*[:\-]?\s*([^.]*)/gi,
    collectMayContain
  );
  // "May contain traces of nuts." / "Traces of sesame."
  body = body.replace(/\b(?:may\s+(?:also\s+)?contain(?:\s+traces?\s+of)?|traces?\s+of)\s*[:\-]?\s*([^.]*)/gi, collectMayContain);

  // "Contains: milk, soy." but not "Contains 2% or less of: salt, ..."
  body = body.replace(
    /\b(?:allergen(?:s|\s+(?:information|advice|declaration|statement))?\s*[:\-]\s*)?contains?\b(?!\s*(?:\d|less|not more|no more|added|one or more))\s*[:\-]?\s*([^.]*)/gi,
    (_full, list: string) => {
      contains.push(...splitList(list));
      return " ";
    }
  );
  body = body.replace(/\bcontains?\s+(?:\d+(?:\.\d+)?\s*%\s*)?(?:or\s+)?less\s+(?:than\s+)?(?:\d+(?:\.\d+)?\s*%\s*)?of\s*[:\-]?/gi, ",");
  body = body.replace(/\ballergen(?:s|\s+(?:information|advice|declaration|statement))?\s*[:\-]?\s*$/i, "");

  return {
    ingredients: splitTopLevel(body).filter(isPlausibleIngredient),
    contains: unique(contains.filter(isPlausibleIngredient)),
    mayContain: unique(mayContain.filter(isPlausibleIngredient)),
  };
}

// ------------------------------------------------------------------ parsing helpers

function splitTopLevel(input: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (char === "(" || char === "[" || char === "{") depth += 1;
    if (char === ")" || char === "]" || char === "}") depth = Math.max(0, depth - 1);

    const next = input[i + 1] ?? "";
    const isSentenceBreak = char === "." && /\s/.test(next) && depth === 0;
    if (depth === 0 && (char === "," || char === ";" || char === "\n" || char === "•" || isSentenceBreak)) {
      pushPart(parts, current);
      current = "";
    } else {
      current += char;
    }
  }

  pushPart(parts, current);
  return parts;
}

function splitList(input: string): string[] {
  return input
    .split(/,|;|\/|&|\band\b|\bor\b/i)
    .map((part) => part.replace(/\b(?:traces?\s+of|other)\b/gi, " ").replace(/[^a-z0-9\s'()-]/gi, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function pushPart(parts: string[], value: string): void {
  const cleaned = value
    .replace(/^[\s\-–*:.]+/, "")
    .replace(/[\s.:]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned) parts.push(cleaned);
}

function isPlausibleIngredient(value: string): boolean {
  const letters = value.replace(/[^a-z]/gi, "");
  return letters.length >= 2 || /\d{3,4}/.test(value);
}

// ------------------------------------------------------------------ matching

interface AliasMatcher {
  entry: LexiconEntry;
  alias: string;
  regex: RegExp;
}

interface TextMatch {
  entry: LexiconEntry;
  start: number;
  end: number;
  fuzzy: boolean;
  distance?: number;
}

const ALIAS_MATCHERS: AliasMatcher[] = LEXICON.flatMap((entry) =>
  unique(entry.aliases.map(normalizeForMatch)).map((alias) => ({
    entry,
    alias,
    regex: new RegExp(`(?<![a-z0-9])${escapeRegex(alias)}(?![a-z0-9])`, "g"),
  }))
);

const CODE_INDEX = new Map<string, LexiconEntry[]>();
for (const entry of LEXICON) {
  for (const code of entry.codes ?? []) {
    const list = CODE_INDEX.get(code) ?? [];
    list.push(entry);
    CODE_INDEX.set(code, list);
  }
}

const CLASS_WORD_REGEX = new RegExp(
  `(?<![a-z0-9])(?:${ADDITIVE_CLASS_WORDS.map((word) => escapeRegex(normalizeForMatch(word))).join("|")})(?![a-z0-9])`
);

const FUZZY_CANDIDATES = ALIAS_MATCHERS.filter((matcher) => matcher.alias.replace(/\s/g, "").length >= 7);

function matchText(text: string): TextMatch[] {
  const norm = normalizeForMatch(text);
  const matches: TextMatch[] = [];

  // 1. Exact alias matches (whole words), honouring per-entry exclusions and negations.
  const maskedByEntry = new Map<string, string>();
  const negatedSpans: { start: number; end: number }[] = [];
  for (const matcher of ALIAS_MATCHERS) {
    let haystack = maskedByEntry.get(matcher.entry.id);
    if (haystack === undefined) {
      haystack = maskPhrases(norm, matcher.entry.excludes ?? []);
      maskedByEntry.set(matcher.entry.id, haystack);
    }
    matcher.regex.lastIndex = 0;
    let found: RegExpExecArray | null;
    while ((found = matcher.regex.exec(haystack))) {
      const start = found.index;
      const end = start + matcher.alias.length;
      if (isNegated(haystack, start, end)) {
        negatedSpans.push({ start, end });
      } else {
        matches.push({ entry: matcher.entry, start, end, fuzzy: false });
      }
    }
  }

  // 2. E / INS codes.
  for (const code of extractCodes(norm)) {
    const entries = CODE_INDEX.get(code) ?? CODE_INDEX.get(code.replace(/[a-z]+$/, "")) ?? [];
    for (const entry of entries) matches.push({ entry, start: -1, end: -1, fuzzy: false });
  }

  // 3. Typo-tolerant matches on words that nothing else explained (OCR errors such as "maltodextrn").
  //    Skipped for ingredients that are already known to be ordinary.
  const skipFuzzy = isBenign(text);
  const fuzzyMatches: TextMatch[] = [];
  const covered = [...matches.filter((m) => m.start >= 0), ...negatedSpans];
  const tokens = tokenize(norm).filter((token) => !covered.some((m) => token.start < m.end && token.end > m.start));
  if (tokens.length > 0 && !skipFuzzy) {
    for (const matcher of FUZZY_CANDIDATES) {
      const wordCount = matcher.alias.split(" ").length;
      for (let i = 0; i + wordCount <= tokens.length; i += 1) {
        const window = tokens.slice(i, i + wordCount);
        if (window.some((token, j) => j > 0 && token.start !== window[j - 1].end + 1)) continue;
        const candidate = window.map((token) => token.word).join(" ");
        // Every word must start with the same letter: OCR garbles letters inside words,
        // while a different first letter usually means a different chemical (citrate vs nitrate).
        const aliasWords = matcher.alias.split(" ");
        if (window.some((token, j) => token.word[0] !== aliasWords[j][0])) continue;
        const maxDistance = matcher.alias.length >= 12 ? 2 : 1;
        if (Math.abs(candidate.length - matcher.alias.length) > maxDistance) continue;
        const distance = candidate === matcher.alias ? maxDistance + 1 : levenshtein(candidate, matcher.alias, maxDistance);
        if (distance <= maxDistance) {
          fuzzyMatches.push({ entry: matcher.entry, start: window[0].start, end: window[window.length - 1].end, fuzzy: true, distance });
        }
      }
    }
  }
  // Keep only the closest guess for each stretch of text. If two different ingredients are
  // equally close ("nitrlte": nitrite or nitrate?), guess neither and leave it for the AI.
  for (const match of fuzzyMatches) {
    const beaten = fuzzyMatches.some((other) => {
      if (other === match || other.start >= match.end || other.end <= match.start) return false;
      const a = other.distance ?? 0;
      const b = match.distance ?? 0;
      return a < b || (a === b && other.entry.id !== match.entry.id);
    });
    if (!beaten) matches.push(match);
  }

  // Within a category, a match inside a longer match is the same ingredient
  // ("corn syrup" inside "high fructose corn syrup"), so keep only the longer one.
  const kept = matches.filter((match, index) => {
    if (match.start < 0) return true;
    return !matches.some(
      (other, otherIndex) =>
        otherIndex !== index &&
        other.start >= 0 &&
        other.entry.category === match.entry.category &&
        other.entry.id !== match.entry.id &&
        other.start <= match.start &&
        other.end >= match.end &&
        other.end - other.start > match.end - match.start
    );
  });

  // "Emulsifier (471)": the named additive explains it, so drop the generic "unnamed emulsifier".
  const specific = kept.filter((match) => !match.entry.id.includes("unnamed"));
  const deduped = kept.filter(
    (match) =>
      !match.entry.id.includes("unnamed") ||
      !specific.some((other) => other.entry.category === match.entry.category)
  );

  // One match per entry; prefer an exact one over a fuzzy one.
  const byEntry = new Map<string, TextMatch>();
  for (const match of deduped) {
    const existing = byEntry.get(match.entry.id);
    if (!existing || (existing.fuzzy && !match.fuzzy)) byEntry.set(match.entry.id, match);
  }
  return [...byEntry.values()];
}

function extractCodes(norm: string): string[] {
  const codes = new Set<string>();
  const prefixed = /(?<![a-z0-9])(?:e|ins)\s?(\d{3,4})(?:\s?([a-d]))?(?![0-9])/g;
  let found: RegExpExecArray | null;
  while ((found = prefixed.exec(norm))) codes.add(`${Number(found[1])}${found[2] ?? ""}`);

  if (CLASS_WORD_REGEX.test(norm)) {
    const bare = /(?<![a-z0-9])(\d{3,4})(?:\s?([a-d]))?(?![0-9])/g;
    while ((found = bare.exec(norm))) {
      const value = Number(found[1]);
      if (value >= 100 && value <= 1599) codes.add(`${value}${found[2] ?? ""}`);
    }
  }
  return [...codes];
}

const NEGATION_BEFORE = /(?:^|\s)(?:no|non|not|without|free\s+from|zero|nil|0)(?:\s+added)?\s+$/;
const NEGATION_AFTER = /^\s+(?:free|less)(?![a-z])/;

function isNegated(text: string, start: number, end: number): boolean {
  const before = text.slice(Math.max(0, start - 18), start);
  const after = text.slice(end, end + 8);
  return NEGATION_BEFORE.test(before) || NEGATION_AFTER.test(after);
}

function maskPhrases(text: string, phrases: string[]): string {
  let masked = text;
  for (const phrase of phrases) {
    const normalized = normalizeForMatch(phrase);
    masked = masked.replace(
      new RegExp(`(?<![a-z0-9])${escapeRegex(normalized)}(?![a-z0-9])`, "g"),
      (hit) => " ".repeat(hit.length)
    );
  }
  return masked;
}

// ------------------------------------------------------------------ unknowns

const DESCRIPTOR_WORDS = new Set([
  "organic", "natural", "refined", "unrefined", "dehydrated", "dried", "roasted", "toasted", "fried", "baked",
  "whole", "wholegrain", "whole grain", "ground", "powdered", "powder", "flakes", "flaked", "chopped", "sliced",
  "diced", "minced", "crushed", "fresh", "frozen", "pure", "edible", "cold pressed", "extra virgin", "virgin",
  "pasteurised", "pasteurized", "concentrated", "puree", "paste", "pieces", "bits", "granules", "split", "raw",
  "premium", "select", "selected", "finest", "mixed", "assorted", "and", "of", "with", "from", "in", "the",
]);

function findUnknownPieces(ingredient: string, matches: TextMatch[]): string[] {
  if (matches.length > 0) return [];
  // "Spices (coriander, cumin, mystery thing)": judge the parts separately.
  const outer = ingredient.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").trim();
  const inner = [...ingredient.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)].flatMap((m) => (m[1] ?? m[2] ?? "").split(/,|;/));
  const pieces = [outer, ...inner].map((piece) => piece.trim()).filter((piece) => piece.replace(/[^a-z]/gi, "").length > 2);
  return pieces.filter((piece) => !isBenign(piece));
}

function isBenign(text: string): boolean {
  const norm = normalizeForMatch(text)
    .replace(/\b(?:no|non|without|zero)(?: added)? [a-z]+\b|\b[a-z]+ free\b/g, " ")
    .replace(/\b\d+(?:\s\d+)?\s?(?:%|percent)?\b/g, " ").replace(/\s+/g, " ").trim();
  if (!norm || BENIGN_INGREDIENTS.has(norm)) return true;
  const core = norm
    .split(" ")
    .filter((word) => !DESCRIPTOR_WORDS.has(word))
    .join(" ");
  if (!core || BENIGN_INGREDIENTS.has(core)) return true;
  if (BENIGN_INGREDIENTS.has(core.replace(/s$/, "")) || BENIGN_INGREDIENTS.has(`${core}s`)) return true;
  // "red chilli powder", "garlic paste": benign when every word group is benign.
  return core.split(" ").every((word) => BENIGN_INGREDIENTS.has(word) || BENIGN_INGREDIENTS.has(word.replace(/s$/, "")));
}

function makeUnknown(piece: string): IngredientFinding {
  const key = normalizeForMatch(piece).replace(/\s+/g, "-");
  return {
    id: `unknown-${key}`,
    name: piece,
    matchedTerm: piece,
    category: "unknown",
    severity: "low",
    summary: "Not in LabelTruth's ingredient database yet. Worth checking separately.",
    whyItMatters: "LabelTruth tells you when it does not recognise something instead of guessing.",
    tags: ["needs verification"],
    source: "rules",
  };
}

// ------------------------------------------------------------------ findings and scoring

function toFinding(entry: LexiconEntry, ingredient: string, source: FindingSource): IngredientFinding {
  return {
    id: entry.id,
    name: entry.name,
    matchedTerm: ingredient,
    category: entry.category,
    severity: entry.severity,
    summary: entry.summary,
    whyItMatters: entry.whyItMatters,
    tags: source === "fuzzy" ? [...entry.tags, "approximate match"] : entry.tags,
    source,
  };
}

function dedupeFindings(findings: IngredientFinding[]): IngredientFinding[] {
  const merged = new Map<string, IngredientFinding>();
  for (const finding of findings) {
    const existing = merged.get(finding.id);
    if (!existing) {
      merged.set(finding.id, { ...finding });
      continue;
    }
    const terms = unique([...existing.matchedTerm.split(" | "), finding.matchedTerm]);
    merged.set(finding.id, {
      ...existing,
      matchedTerm: terms.join(" | "),
      tags: unique([...existing.tags, ...finding.tags]),
      source: existing.source === "rules" || finding.source === "rules" ? "rules" : existing.source,
    });
  }
  return [...merged.values()];
}

function buildAnalysis(input: {
  normalizedText: string;
  ingredients: string[];
  findings: IngredientFinding[];
  declaredAllergens?: string[];
  mayContain?: string[];
}): ScanAnalysis {
  const findings = input.findings;
  const hiddenSugars = findings.filter((finding) => finding.category === "hidden-sugar");
  const allergens = findings.filter((finding) => finding.category === "allergen");
  const additives = findings.filter((finding) => finding.category === "additive");
  const ultraProcessedMarkers = findings.filter((finding) => finding.category === "ultra-processed");
  const unknowns = findings.filter((finding) => finding.category === "unknown");

  const firstSugarPosition = input.ingredients.findIndex((ingredient) =>
    hiddenSugars.some((sugar) => sugar.matchedTerm.split(" | ").includes(ingredient))
  );

  const score = calculateScore({
    additives,
    allergens,
    hiddenSugars,
    ultraProcessedMarkers,
    unknowns,
    sugarIsMajorIngredient: firstSugarPosition >= 0 && firstSugarPosition < 3,
  });
  const rating = getRating(score);

  return {
    normalizedText: input.normalizedText,
    ingredients: input.ingredients,
    findings,
    hiddenSugars,
    allergens,
    additives,
    ultraProcessedMarkers,
    unknowns,
    score,
    rating,
    verdict: getVerdict(rating, additives.length, hiddenSugars.length, ultraProcessedMarkers.length),
    quickTake: getQuickTake(rating, findings.length, firstSugarPosition),
    declaredAllergens: input.declaredAllergens,
    mayContain: input.mayContain,
  };
}

function calculateScore(input: {
  additives: IngredientFinding[];
  allergens: IngredientFinding[];
  hiddenSugars: IngredientFinding[];
  ultraProcessedMarkers: IngredientFinding[];
  unknowns: IngredientFinding[];
  sugarIsMajorIngredient: boolean;
}): number {
  const severityPoints = [...input.additives, ...input.hiddenSugars, ...input.ultraProcessedMarkers].reduce(
    (total, finding) => total + severityWeight(finding.severity),
    0
  );
  const realAllergens = input.allergens.filter((finding) => !finding.tags.includes("may contain"));
  const allergenSignal = realAllergens.length > 0 ? 8 : 0;
  const unknownSignal = Math.min(12, input.unknowns.length * 2);
  const sugarSignal = (input.sugarIsMajorIngredient ? 10 : 0) + (input.hiddenSugars.length >= 3 ? 6 : 0);

  return Math.min(100, Math.round(severityPoints + allergenSignal + unknownSignal + sugarSignal));
}

function severityWeight(severity: FindingSeverity): number {
  if (severity === "high") return 22;
  if (severity === "medium") return 14;
  return 7;
}

function getRating(score: number): RatingLevel {
  if (score >= 58) return "red";
  if (score >= 28) return "yellow";
  return "green";
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function getVerdict(rating: RatingLevel, additiveCount: number, sugarCount: number, processedCount: number): string {
  if (rating === "red") {
    return `Highly processed - ${plural(additiveCount, "additive")}, ${plural(sugarCount, "sugar")}, ${plural(processedCount, "processing marker")}.`;
  }
  if (rating === "yellow") {
    return `Moderately processed - ${plural(additiveCount, "additive")} and ${plural(sugarCount, "sugar")} to review.`;
  }
  return "Low concern - few processing signals in this ingredient list.";
}

function getQuickTake(rating: RatingLevel, findingCount: number, firstSugarPosition: number): string {
  if (firstSugarPosition === 0) return "Sugar is the first ingredient, so there is more of it than anything else.";
  if (rating === "red") return "Pause before buying. This label has several signals worth checking.";
  if (rating === "yellow") return "Reasonable to compare. A few ingredients deserve a second look.";
  if (findingCount === 0) return "No flags found in LabelTruth's ingredient database.";
  return "Mostly straightforward, with a small number of explainable flags.";
}

// ------------------------------------------------------------------ text utilities

interface Token {
  word: string;
  start: number;
  end: number;
}

function tokenize(text: string): Token[] {
  return [...text.matchAll(/[a-z0-9]+/g)].map((m) => ({ word: m[0], start: m.index ?? 0, end: (m.index ?? 0) + m[0].length }));
}

/** Bounded Levenshtein distance; returns maxDistance + 1 as soon as the bound is exceeded. */
function levenshtein(a: string, b: string, maxDistance: number): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      rowMin = Math.min(rowMin, current[j]);
    }
    if (rowMin > maxDistance) return maxDistance + 1;
    previous = current;
  }
  return previous[b.length];
}

function normalizeWhitespace(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

/** Lowercase, keep letters and digits (including inside brackets), collapse everything else to single spaces. */
export function normalizeForMatch(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function unique<T>(values: T[]): T[] {
  return Array.from(new Set(values));
}
