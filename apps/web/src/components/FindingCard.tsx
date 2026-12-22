import { AlertTriangle, Bot, Candy, FlaskConical, HelpCircle, ShieldAlert, Factory } from "lucide-react";
import type { FindingCategory, IngredientFinding } from "@labeltruth/shared";

export const CATEGORY_META: Record<FindingCategory, { label: string; plural: string; icon: typeof Candy }> = {
  allergen: { label: "Allergen", plural: "Allergens", icon: ShieldAlert },
  "hidden-sugar": { label: "Sugar", plural: "Sugars", icon: Candy },
  additive: { label: "Additive", plural: "Additives", icon: FlaskConical },
  "ultra-processed": { label: "Processing", plural: "Processing markers", icon: Factory },
  unknown: { label: "Unrecognized", plural: "Unrecognized", icon: HelpCircle },
};

const SEVERITY_LABEL = { high: "High", medium: "Medium", low: "Low" } as const;

interface FindingCardProps {
  finding: IngredientFinding;
  isProfileConflict?: boolean;
  /** Position in the list, used to stagger the entrance animation. */
  index?: number;
}

export function FindingCard({ finding, isProfileConflict = false, index = 0 }: FindingCardProps) {
  const meta = CATEGORY_META[finding.category];
  const Icon = meta.icon;
  const isTrace = finding.tags.includes("may contain");
  const foundAs = finding.matchedTerm
    .split(" | ")
    .filter((term) => term.trim().toLowerCase() !== finding.name.toLowerCase());
  const tags = finding.tags.filter(
    (tag) => !["allergen", "added sugar", "additive", "AI-classified", "approximate match", "needs verification", "declared", "may contain"].includes(tag)
  );

  return (
    <article
      className={`finding finding--${finding.category}${isProfileConflict ? " finding--conflict" : ""}`}
      style={{ animationDelay: `${Math.min(index, 12) * 55}ms` }}
    >
      <div className="finding__icon" aria-hidden="true">
        <Icon size={18} />
      </div>
      <div className="finding__body">
        <div className="finding__top">
          <h4>{finding.name}</h4>
          <div className="finding__badges">
            {isProfileConflict && (
              <span className="badge badge--conflict">
                <AlertTriangle size={12} aria-hidden="true" /> Your profile
              </span>
            )}
            {finding.category !== "unknown" && !isTrace && (
              <span className={`badge badge--sev-${finding.severity}`}>{SEVERITY_LABEL[finding.severity]}</span>
            )}
            {isTrace && <span className="badge">May contain</span>}
            {finding.tags.includes("declared") && <span className="badge">Declared</span>}
          </div>
        </div>

        <p>
          {finding.category === "unknown"
            ? "Not in LabelTruth's database yet. Look it up if it matters to you."
            : finding.summary}
        </p>

        {foundAs.length > 0 && (
          <p className="finding__found">
            Found as: <span className="mono">{foundAs.join(", ")}</span>
          </p>
        )}

        {finding.category !== "unknown" && (
          <details>
            <summary>Why it matters</summary>
            <p>{finding.whyItMatters}</p>
          </details>
        )}

        {(tags.length > 0 || finding.source === "ai" || finding.source === "fuzzy") && (
          <div className="finding__tags">
            {finding.source === "ai" && (
              <span className="tag tag--ai">
                <Bot size={12} aria-hidden="true" /> AI-classified
              </span>
            )}
            {finding.source === "fuzzy" && <span className="tag tag--warn">Approximate match</span>}
            {tags.slice(0, 4).map((tag) => (
              <span className="tag" key={tag}>
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
