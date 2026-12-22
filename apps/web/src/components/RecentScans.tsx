import { useEffect, useState } from "react";
import { Camera, Crop, History, Sun, ZoomIn } from "lucide-react";
import type { RatingLevel } from "@labeltruth/shared";
import { API_BASE } from "../lib/api";
import { RATING_LABEL } from "../lib/types";

interface SavedScanSummary {
  id: string;
  createdAt: string;
  ingredients: string[];
  genericRating: RatingLevel;
  personalizedRating: RatingLevel | null;
}

interface RecentScansProps {
  token: string;
  refreshKey: number;
  activeScanId: string | null;
  onOpen: (scanId: string) => void;
}

export function RecentScans({ token, refreshKey, activeScanId, onOpen }: RecentScansProps) {
  const [scans, setScans] = useState<SavedScanSummary[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/scans/history?limit=5`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.json() : { scans: [] }))
      .then((data) => {
        if (!cancelled) setScans(data.scans ?? []);
      })
      .catch(() => {
        if (!cancelled) setScans([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token, refreshKey]);

  return (
    <div className="side-card" data-reveal>
      <div className="side-card__head">
        <History size={18} aria-hidden="true" />
        <h3>Recent scans</h3>
      </div>

      {scans === null ? (
        <div className="skeleton-list" aria-label="Loading recent scans">
          <span />
          <span />
          <span />
        </div>
      ) : scans.length === 0 ? (
        <p className="muted">Your scans will show up here so you can come back to them.</p>
      ) : (
        <ul className="recent">
          {scans.map((scan) => {
            const rating = scan.personalizedRating ?? scan.genericRating;
            return (
              <li key={scan.id}>
                <button
                  type="button"
                  className={`recent__item${scan.id === activeScanId ? " recent__item--active" : ""}`}
                  onClick={() => onOpen(scan.id)}
                >
                  <span className={`recent__dot recent__dot--${rating}`} title={RATING_LABEL[rating]} />
                  <span className="recent__text">
                    <span className="recent__title">{describe(scan.ingredients)}</span>
                    <span className="recent__meta">
                      {RATING_LABEL[rating]} · {timeAgo(scan.createdAt)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function PhotoTips() {
  return (
    <div className="side-card side-card--tips" data-reveal>
      <div className="side-card__head">
        <Camera size={18} aria-hidden="true" />
        <h3>Better photos, better results</h3>
      </div>
      <ul className="tips">
        <li>
          <Crop size={16} aria-hidden="true" /> Fill the frame with just the ingredient list
        </li>
        <li>
          <Sun size={16} aria-hidden="true" /> Avoid glare on shiny packets
        </li>
        <li>
          <ZoomIn size={16} aria-hidden="true" /> Hold steady so small print stays sharp
        </li>
      </ul>
      <p className="tips__kbd">
        Tip: copy a screenshot and press <kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>V</kbd> anywhere to scan it.
      </p>
    </div>
  );
}

function describe(ingredients: string[]): string {
  const names = ingredients.slice(0, 3).map((ingredient) => ingredient.replace(/\s*[([].*$/, ""));
  return names.join(", ") + (ingredients.length > 3 ? "…" : "");
}

function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
