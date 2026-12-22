import { useEffect, useState } from "react";
import { ArrowUpRight, Leaf } from "lucide-react";
import { API_BASE } from "../lib/api";

export interface Alternative {
  offId: string;
  name: string;
  category: string;
  score: number;
  reason: string;
}

interface AlternativeSuggestionsProps {
  scanId: string;
  token: string;
  genericRating: string;
  personalizedRating?: string;
}

export function AlternativeSuggestions({ scanId, token, genericRating, personalizedRating }: AlternativeSuggestionsProps) {
  const [alternatives, setAlternatives] = useState<Alternative[] | null>(null);
  const [error, setError] = useState(false);

  const worthLooking = [genericRating, personalizedRating].some((rating) => rating === "yellow" || rating === "red");

  useEffect(() => {
    if (!worthLooking) return;
    let cancelled = false;
    setAlternatives(null);
    setError(false);
    fetch(`${API_BASE}/api/scans/${scanId}/alternatives`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => !cancelled && setAlternatives(data.alternatives || []))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [scanId, token, worthLooking]);

  if (!worthLooking) return null;

  return (
    <div className="alternatives">
      <div className="alternatives__head">
        <Leaf size={20} aria-hidden="true" />
        <h3>Healthier swaps</h3>
      </div>

      {error ? (
        <p className="muted">We couldn't load suggestions right now.</p>
      ) : alternatives === null ? (
        <div className="alternatives__grid">
          <div className="skeleton-card skeleton-card--sm" />
          <div className="skeleton-card skeleton-card--sm" />
          <div className="skeleton-card skeleton-card--sm" />
        </div>
      ) : alternatives.length === 0 ? (
        <p className="muted">No swaps found for this kind of product yet.</p>
      ) : (
        <div className="alternatives__grid">
          {alternatives.map((alt) => (
            <a
              key={alt.offId}
              className="alt"
              href={`https://world.openfoodfacts.org/product/${alt.offId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="alt__score">{alt.score}% better</span>
              <strong>{alt.name}</strong>
              <span className="alt__category">{alt.category}</span>
              <span className="alt__reason">{alt.reason}</span>
              <span className="alt__link">
                Open Food Facts <ArrowUpRight size={14} aria-hidden="true" />
              </span>
            </a>
          ))}
        </div>
      )}
      <p className="alternatives__source">From Open Food Facts, ranked by Nutri-Score and NOVA processing level.</p>
    </div>
  );
}
