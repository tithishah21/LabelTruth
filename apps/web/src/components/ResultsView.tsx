import { useMemo, useState } from "react";
import { AlertTriangle, Check, ClipboardList, Copy, Info, SlidersHorizontal, UserRound } from "lucide-react";
import type { FindingCategory, IngredientFinding, ScanAnalysis } from "@labeltruth/shared";
import { AlternativeSuggestions } from "./AlternativeSuggestions";
import { CATEGORY_META, FindingCard } from "./FindingCard";
import { ALLERGEN_OPTIONS, RATING_LABEL, labelFor, type PersonalizedAnalysis, type ProfileSummary } from "../lib/types";
import { useCountUp } from "../lib/useScrollReveal";

const CATEGORY_ORDER: FindingCategory[] = ["allergen", "hidden-sugar", "additive", "ultra-processed", "unknown"];
const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

type Filter = "all" | FindingCategory;

interface ResultsViewProps {
  analysis: ScanAnalysis | null;
  personalized: PersonalizedAnalysis;
  profile: ProfileSummary | null;
  scanId: string | null;
  token: string;
  onEditProfile: () => void;
}

export function ResultsView({ analysis, personalized, profile, scanId, token, onEditProfile }: ResultsViewProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [copied, setCopied] = useState(false);
  const animatedScore = useCountUp(personalized.score ?? analysis?.score ?? 0);

  const conflictTerms = useMemo(() => {
    const terms = [
      ...(personalized.profileMatches?.flatMap((match) => match.matchedIngredients) ?? []),
      ...(personalized.findings?.flatMap((finding) => finding.matchedTerm.split(" | ")) ?? []),
    ];
    return new Set(terms.map((term) => term.replace(/^may contain:\s*/i, "").toLowerCase().trim()));
  }, [personalized]);

  const isConflict = (finding: IngredientFinding) =>
    finding.matchedTerm.split(" | ").some((term) => conflictTerms.has(term.toLowerCase().trim()));

  const sorted = useMemo(() => {
    if (!analysis) return [];
    return [...analysis.findings].sort(
      (a, b) =>
        Number(isConflict(b)) - Number(isConflict(a)) ||
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
        SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis, conflictTerms]);

  if (!analysis) {
    return (
      <section className="results section" id="results" aria-labelledby="results-title">
        <div className="section__head">
          <span className="eyebrow">Step 2</span>
          <h2 id="results-title">Your breakdown</h2>
        </div>
        <div className="empty">
          <ClipboardList size={32} aria-hidden="true" />
          <h3>No label scanned yet</h3>
          <p>Upload a photo or paste an ingredient list above. Results show up here, sorted by what matters most.</p>
        </div>
      </section>
    );
  }

  const counts = Object.fromEntries(
    CATEGORY_ORDER.map((category) => [category, analysis.findings.filter((finding) => finding.category === category).length])
  ) as Record<FindingCategory, number>;

  const rating = personalized.rating ?? analysis.rating;
  const score = personalized.score ?? analysis.score;
  const ratedForYou = Boolean(personalized.rating && personalized.rating !== analysis.rating);
  const visible = filter === "all" ? sorted : sorted.filter((finding) => finding.category === filter);

  const personalGroups = groupPersonal(personalized);

  async function copySummary() {
    if (!analysis) return;
    const lines = [
      `LabelTruth: ${RATING_LABEL[rating]} (concern score ${score}/100)`,
      analysis.verdict,
      ...CATEGORY_ORDER.filter((category) => counts[category] > 0).map(
        (category) =>
          `${CATEGORY_META[category].plural}: ${analysis.findings
            .filter((finding) => finding.category === category)
            .map((finding) => finding.name)
            .join(", ")}`
      ),
      ...personalGroups.map((group) => `For you, ${group.label}: ${group.items.join(", ")}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  const hasProfile = Boolean(
    profile && (profile.allergies.length > 0 || profile.medicalCondition || profile.dietType)
  );

  const flaggedIngredients = new Map<string, FindingCategory>();
  for (const finding of sorted) {
    for (const term of finding.matchedTerm.split(" | ")) {
      const key = term.toLowerCase().trim();
      if (!flaggedIngredients.has(key)) flaggedIngredients.set(key, finding.category);
    }
  }

  return (
    <section className="results section" id="results" aria-labelledby="results-title">
      <div className="section__head">
        <span className="eyebrow">Step 2</span>
        <h2 id="results-title">Your breakdown</h2>
      </div>

      <div className="results__grid" key={analysis.normalizedText}>
        {/* Summary panel, styled like a nutrition-facts table */}
        <aside className="facts pop-in" aria-label="Summary">
          <div className="facts__title">Label Facts</div>
          <div className="facts__sub">{analysis.ingredients.length} ingredients analyzed</div>
          <div className="facts__rule facts__rule--thick" />

          <div className={`facts__rating facts__rating--${rating}`}>
            <span className="facts__light" aria-hidden="true" />
            <div>
              <strong>{RATING_LABEL[rating]}</strong>
              {ratedForYou && <span>Rated for your profile</span>}
            </div>
          </div>

          <div className="meter" aria-label={`Concern score ${score} out of 100`}>
            <div className="meter__labels">
              <span>Concern score</span>
              <b>
                {animatedScore}
                <small>/100</small>
              </b>
            </div>
            <div className="meter__track">
              <div className={`meter__fill meter__fill--${rating}`} style={{ width: `${Math.max(3, score)}%` }} key={`${score}-${rating}`} />
              <span className="meter__tick" style={{ left: "28%" }} />
              <span className="meter__tick" style={{ left: "58%" }} />
            </div>
            <div className="meter__scale" aria-hidden="true">
              <span>Low</span>
              <span>Worth a look</span>
              <span>High</span>
            </div>
          </div>

          <div className="facts__rule" />
          <p className="facts__verdict">{analysis.verdict}</p>
          <p className="facts__take">{analysis.quickTake}</p>
          <div className="facts__rule facts__rule--thick" />

          <div className="facts__rows" role="group" aria-label="Filter by category">
            {CATEGORY_ORDER.map((category) => (
              <button
                key={category}
                type="button"
                className={`facts__row${filter === category ? " facts__row--active" : ""}`}
                onClick={() => setFilter(filter === category ? "all" : category)}
                disabled={counts[category] === 0}
                aria-pressed={filter === category}
              >
                <span className={`dot dot--${category}`} aria-hidden="true" />
                <span>{CATEGORY_META[category].plural}</span>
                <CountUp value={counts[category]} />
              </button>
            ))}
          </div>
          <div className="facts__rule" />
          <button type="button" className="btn btn--outline btn--sm btn--block facts__copy" onClick={copySummary}>
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            {copied ? "Copied to clipboard" : "Copy summary"}
          </button>
          <p className="facts__foot">Tap a row to filter. Not medical advice.</p>
        </aside>

        <div className="results__main">
          {personalGroups.length > 0 ? (
            <div className="alert alert--conflict shake-in" role="alert">
              <AlertTriangle size={22} aria-hidden="true" />
              <div>
                <h3>Heads up: this clashes with your profile</h3>
                <ul>
                  {personalGroups.map((group) => (
                    <li key={group.label}>
                      <strong>{group.label}</strong>
                      <span>{group.items.join(", ")}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : hasProfile ? (
            <div className="alert alert--ok">
              <UserRound size={20} aria-hidden="true" />
              <p>
                <strong>No clashes with your profile.</strong> Nothing here matches your allergies, condition or diet.
              </p>
            </div>
          ) : (
            <div className="alert alert--info">
              <Info size={20} aria-hidden="true" />
              <p>
                <strong>Make it personal.</strong> Add your allergies, a condition or a diet and we'll flag what matters to you.
              </p>
              <button type="button" className="btn btn--outline btn--sm" onClick={onEditProfile}>
                <SlidersHorizontal size={15} aria-hidden="true" />
                Set up profile
              </button>
            </div>
          )}

          <div className="tabs" role="tablist" aria-label="Findings by category">
            <button type="button" role="tab" aria-selected={filter === "all"} className="tab" onClick={() => setFilter("all")}>
              All <span>{analysis.findings.length}</span>
            </button>
            {CATEGORY_ORDER.filter((category) => counts[category] > 0).map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={filter === category}
                className={`tab tab--${category}`}
                onClick={() => setFilter(category)}
              >
                {CATEGORY_META[category].plural} <span>{counts[category]}</span>
              </button>
            ))}
          </div>

          <div className="findings" role="tabpanel">
            {visible.length > 0 ? (
              visible.map((finding, index) => (
                <FindingCard
                  key={`${filter}-${finding.id}-${finding.matchedTerm}`}
                  finding={finding}
                  isProfileConflict={isConflict(finding)}
                  index={index}
                />
              ))
            ) : (
              <div className="empty empty--small">
                <p>Nothing flagged. This ingredient list looks straightforward.</p>
              </div>
            )}
          </div>

          <details className="ingredients" open={analysis.ingredients.length <= 14}>
            <summary>
              Full ingredient list <span>({analysis.ingredients.length})</span>
            </summary>
            <ol className="ingredients__list">
              {analysis.ingredients.map((ingredient, index) => {
                const category = flaggedIngredients.get(ingredient.toLowerCase().trim());
                return (
                  <li key={`${ingredient}-${index}`} className={category ? `chip chip--${category}` : "chip"}>
                    <span className="chip__n">{index + 1}</span>
                    {ingredient}
                  </li>
                );
              })}
            </ol>
            {(analysis.declaredAllergens?.length || analysis.mayContain?.length) ? (
              <p className="ingredients__note">
                {analysis.declaredAllergens?.length ? <>Label says contains: <b>{analysis.declaredAllergens.join(", ")}</b>. </> : null}
                {analysis.mayContain?.length ? <>May contain: <b>{analysis.mayContain.join(", ")}</b>.</> : null}
              </p>
            ) : null}
          </details>

          {scanId && (
            <AlternativeSuggestions scanId={scanId} token={token} genericRating={analysis.rating} personalizedRating={personalized.rating} />
          )}
        </div>
      </div>
    </section>
  );
}

function groupPersonal(personalized: PersonalizedAnalysis): { label: string; items: string[] }[] {
  const groups: { label: string; items: string[] }[] = [];
  for (const match of personalized.profileMatches ?? []) {
    groups.push({ label: `${labelFor(ALLERGEN_OPTIONS, match.allergen)} allergy`, items: unique(match.matchedIngredients) });
  }
  const byName = new Map<string, string[]>();
  for (const finding of personalized.findings ?? []) {
    const label = finding.name
      .replace(/^Flagged for (\w)/, (_m, c: string) => c.toUpperCase())
      .replace(/^Not compatible with (\w)/, (_m, c: string) => `Not ${c}`);
    byName.set(label, [...(byName.get(label) ?? []), finding.matchedTerm]);
  }
  for (const [label, items] of byName) groups.push({ label, items: unique(items) });
  return groups;
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function CountUp({ value }: { value: number }) {
  const shown = useCountUp(value, 500);
  return <b>{shown}</b>;
}
