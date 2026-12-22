import { createHash } from "node:crypto";
import { normalizeForMatch, type FindingCategory, type FindingSeverity } from "@labeltruth/shared";

// Gemini is used for two things:
//   1. reading the ingredient list from a label photo (vision), and
//   2. classifying ingredients the built-in database does not know.
// The built-in rules always run first; AI only fills gaps. If every model is
// down or slow, callers get null / an empty result and the app still works.
//
// Models are tried in order. Override with GEMINI_MODELS="model-a,model-b".

const DEFAULT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"];
const MODELS = (process.env.GEMINI_MODELS ?? process.env.GEMINI_MODEL ?? "")
  .split(",")
  .map((model) => model.trim())
  .filter(Boolean);
const MODEL_CHAIN = MODELS.length > 0 ? MODELS : DEFAULT_MODELS;

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const RETRYABLE = new Set([404, 408, 429, 500, 502, 503, 504]);

export interface AiIngredientVerdict {
  ingredient: string;
  benign: boolean;
  name: string;
  category: Exclude<FindingCategory, "unknown"> | "unknown";
  severity: FindingSeverity;
  summary: string;
  whyItMatters: string;
  tags: string[];
}

export interface LabelReading {
  found: boolean;
  ingredientsText: string;
  containsStatement: string;
  mayContainStatement: string;
  confidence: "high" | "medium" | "low";
  model: string;
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

// ------------------------------------------------------------------ transport

interface GeminiRequest {
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
  schema: Record<string, unknown>;
  maxOutputTokens: number;
  timeoutMs: number;
}

async function callGemini(request: GeminiRequest): Promise<{ json: unknown; model: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const deadline = Date.now() + request.timeoutMs;

  for (const model of MODEL_CHAIN) {
    const remaining = deadline - Date.now();
    if (remaining < 1500) break;

    try {
      const response = await fetch(`${API_BASE}/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        signal: AbortSignal.timeout(remaining),
        body: JSON.stringify({
          contents: [{ role: "user", parts: request.parts }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: request.maxOutputTokens,
            responseMimeType: "application/json",
            responseSchema: request.schema,
          },
        }),
      });

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 200);
        console.warn(`Gemini ${model} returned ${response.status}: ${detail}`);
        if (RETRYABLE.has(response.status)) continue;
        return null;
      }

      const data = await response.json();
      const text: string =
        data?.candidates?.[0]?.content?.parts
          ?.map((part: { text?: string; thought?: boolean }) => (part.thought ? "" : part.text ?? ""))
          .join("")
          .trim() ?? "";
      if (!text) {
        console.warn(`Gemini ${model} returned no text (finishReason: ${data?.candidates?.[0]?.finishReason})`);
        continue;
      }
      return { json: JSON.parse(text), model };
    } catch (error) {
      const reason = error instanceof Error ? error.name === "TimeoutError" ? "timed out" : error.message : String(error);
      console.warn(`Gemini ${model} failed: ${reason}`);
    }
  }

  return null;
}

// ------------------------------------------------------------------ 1. label photo -> ingredient text

const LABEL_SCHEMA = {
  type: "OBJECT",
  properties: {
    found: { type: "BOOLEAN", description: "True if an ingredient list is visible in the image." },
    ingredientsText: {
      type: "STRING",
      description: "The ingredient list exactly as printed, without the word 'Ingredients:'. Empty if not found.",
    },
    containsStatement: { type: "STRING", description: "Text of a 'Contains:' allergen statement, or empty." },
    mayContainStatement: { type: "STRING", description: "Text of a 'May contain' / 'traces of' / shared-facility statement, or empty." },
    confidence: { type: "STRING", enum: ["high", "medium", "low"], description: "How legible the list was." },
  },
  required: ["found", "ingredientsText", "containsStatement", "mayContainStatement", "confidence"],
};

const LABEL_PROMPT = `You read food packaging. Find the INGREDIENTS list in this photo and transcribe it.
Rules:
- Copy the ingredients exactly as printed, in the printed order, with brackets, percentages and E/INS numbers (e.g. "Emulsifier (322, 471)").
- Join text that wraps across lines. Fix only obvious letter-level OCR confusions (0/O, 1/l); never add, guess or reorder ingredients.
- If the label is in several languages, use the English list.
- Do not include nutrition tables, addresses, storage instructions or marketing text.
- Put "Contains ..." and "May contain ..." allergen sentences in their own fields, not in ingredientsText.
- If no ingredient list is readable, set found to false and leave the text fields empty.`;

const labelCache = new Map<string, LabelReading>();

/** Read the ingredient list from a label photo. Identical images return the identical cached result. */
export async function readLabelImage(base64Data: string, mimeType: string): Promise<LabelReading | null> {
  const key = createHash("sha256").update(base64Data).digest("hex");
  const cached = labelCache.get(key);
  if (cached) return cached;

  const result = await callGemini({
    parts: [{ inlineData: { mimeType, data: base64Data } }, { text: LABEL_PROMPT }],
    schema: LABEL_SCHEMA,
    maxOutputTokens: 2048,
    timeoutMs: 30_000,
  });
  if (!result) return null;

  const raw = result.json as Partial<LabelReading>;
  const reading: LabelReading = {
    found: Boolean(raw.found) && typeof raw.ingredientsText === "string" && raw.ingredientsText.trim().length > 0,
    ingredientsText: clean(raw.ingredientsText),
    containsStatement: clean(raw.containsStatement),
    mayContainStatement: clean(raw.mayContainStatement),
    confidence: raw.confidence === "high" || raw.confidence === "medium" ? raw.confidence : "low",
    model: result.model,
  };

  remember(labelCache, key, reading, 200);
  return reading;
}

/** Turn a reading into label text the analyzer understands. */
export function labelReadingToText(reading: LabelReading): string {
  const parts = [`Ingredients: ${reading.ingredientsText.replace(/^ingredients?\s*[:\-]\s*/i, "")}`];
  if (reading.containsStatement) parts.push(`Contains: ${reading.containsStatement.replace(/^contains?\s*[:\-]?\s*/i, "")}`);
  if (reading.mayContainStatement) {
    parts.push(`May contain: ${reading.mayContainStatement.replace(/^may\s+contain(\s+traces\s+of)?\s*[:\-]?\s*/i, "")}`);
  }
  return parts.map((part) => part.replace(/[.\s]+$/, "")).join(". ") + ".";
}

// ------------------------------------------------------------------ 2. classify unknown ingredients

const CLASSIFY_SCHEMA = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      ingredient: { type: "STRING", description: "The input ingredient, copied exactly." },
      benign: { type: "BOOLEAN", description: "True for ordinary whole foods, spices, vitamins and minerals that need no warning." },
      name: { type: "STRING", description: "Common name, with the substance name for E/INS codes." },
      category: { type: "STRING", enum: ["additive", "hidden-sugar", "allergen", "ultra-processed", "unknown"] },
      severity: { type: "STRING", enum: ["low", "medium", "high"] },
      summary: { type: "STRING", description: "What it is, under 15 words." },
      whyItMatters: { type: "STRING", description: "Why a shopper might care, under 20 words. No medical claims." },
      tags: { type: "ARRAY", items: { type: "STRING" } },
    },
    required: ["ingredient", "benign", "name", "category", "severity", "summary", "whyItMatters", "tags"],
  },
};

const CLASSIFY_PROMPT = `You are a food-label analyst. Classify each ingredient from a packaged-food label.
Categories:
- hidden-sugar: any sugar or sugar syrup, including added sugar, juice concentrates and malt syrups.
- additive: preservatives, colours, sweeteners, emulsifiers, thickeners, flavour enhancers, other E/INS substances.
- allergen: milk, egg, peanut, tree nuts, soy, gluten grains, fish, crustaceans, molluscs, sesame, mustard, celery, lupin, sulphites.
- ultra-processed: industrial ingredients not used in home cooking (hydrogenated or interesterified fats, protein isolates, modified starch, flavourings, hydrolysed proteins).
- unknown: you cannot tell what it is (for example OCR garbage).
Set benign=true for ordinary foods (vegetables, fruits, grains, spices, herbs, salt, water, vitamins, minerals). Severity: high = strong concern or major allergen, medium = worth limiting, low = minor.
Be factual and conservative. Return one object per input, in the same order.
Ingredients: `;

const classifyCache = new Map<string, AiIngredientVerdict>();

/**
 * Classify ingredients the rules did not recognise.
 * Returns a map keyed by normalized ingredient text. Ingredients the AI could not
 * classify are absent from the map, so they stay "unknown".
 */
export async function classifyUnknownIngredients(ingredients: string[]): Promise<Map<string, AiIngredientVerdict>> {
  const results = new Map<string, AiIngredientVerdict>();
  const pending: string[] = [];

  for (const ingredient of new Set(ingredients.map((value) => value.trim()).filter(Boolean))) {
    const key = normalizeForMatch(ingredient);
    const cached = classifyCache.get(key);
    if (cached) results.set(key, cached);
    else pending.push(ingredient);
  }
  if (pending.length === 0 || !isGeminiConfigured()) return results;

  const batch = pending.slice(0, 25);
  const result = await callGemini({
    parts: [{ text: CLASSIFY_PROMPT + JSON.stringify(batch) }],
    schema: CLASSIFY_SCHEMA,
    maxOutputTokens: Math.min(4096, 300 + batch.length * 160),
    timeoutMs: 15_000,
  });
  if (!result || !Array.isArray(result.json)) return results;

  const items = result.json as Partial<AiIngredientVerdict>[];
  items.forEach((item, index) => {
    // Match by the echoed ingredient; fall back to position only when the echo is missing.
    const echoed = typeof item.ingredient === "string" ? normalizeForMatch(item.ingredient) : "";
    const source = batch.find((value) => normalizeForMatch(value) === echoed) ?? (echoed ? undefined : batch[index]);
    if (!source) return;

    const verdict = toVerdict(source, item);
    if (!verdict) return;
    const key = normalizeForMatch(source);
    results.set(key, verdict);
    remember(classifyCache, key, verdict, 5000);
  });

  return results;
}

function toVerdict(ingredient: string, item: Partial<AiIngredientVerdict>): AiIngredientVerdict | null {
  const categories = ["additive", "hidden-sugar", "allergen", "ultra-processed", "unknown"];
  const category = categories.includes(item.category as string) ? (item.category as AiIngredientVerdict["category"]) : "unknown";
  if (category === "unknown" && !item.benign) return null; // nothing learned
  return {
    ingredient,
    benign: Boolean(item.benign),
    name: clean(item.name) || ingredient,
    category,
    severity: item.severity === "high" || item.severity === "medium" ? item.severity : "low",
    summary: clean(item.summary) || "Classified by AI.",
    whyItMatters: clean(item.whyItMatters) || "Check this ingredient if it matters to you.",
    tags: Array.isArray(item.tags) ? item.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 4) : [],
  };
}

// ------------------------------------------------------------------ helpers

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function remember<T>(cache: Map<string, T>, key: string, value: T, limit: number): void {
  if (cache.size >= limit) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
}
