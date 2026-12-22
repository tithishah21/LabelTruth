import { useEffect, useState } from "react";
import { AlertCircle, Candy, CalendarDays, Factory, ShieldAlert, Sun } from "lucide-react";
import { API_BASE } from "../lib/api";
import { useCountUp } from "../lib/useScrollReveal";

interface Window {
  hiddenSugarGrams: number;
  ultraProcessedCount: number;
  allergenFlagCount: number;
}

interface ExposureSummary {
  today: Window;
  week: Window;
}

interface DashboardProps {
  token: string;
  /** Bump to reload after a new scan. */
  refreshKey: number;
}

// WHO suggests keeping free sugars under ~50 g a day (ideally 25 g).
const DAILY_SUGAR_GUIDE = 50;

export function ExposureDashboard({ token, refreshKey }: DashboardProps) {
  const [summary, setSummary] = useState<ExposureSummary | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/exposure/summary`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled) {
          setSummary(data);
          setError(false);
        }
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [token, refreshKey]);

  if (error) {
    return (
      <div className="alert alert--info" data-reveal>
        <AlertCircle size={20} aria-hidden="true" />
        <p>We couldn't load your totals right now. They'll appear once the server is reachable.</p>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="exposure">
        <div className="exposure__card skeleton-card" />
        <div className="exposure__card skeleton-card" />
      </div>
    );
  }

  const nothingYet =
    summary.week.hiddenSugarGrams + summary.week.ultraProcessedCount + summary.week.allergenFlagCount === 0;

  return (
    <>
      <div className="exposure">
        <ExposureCard title="Today" icon={<Sun size={20} aria-hidden="true" />} data={summary.today} showGuide />
        <ExposureCard title="This week" icon={<CalendarDays size={20} aria-hidden="true" />} data={summary.week} />
      </div>
      <p className="exposure__note">
        {nothingYet
          ? "Scan a few products and your totals will build up here."
          : "Sugar grams are estimates from the sugars we find (4–12 g each), not exact nutrition values."}
      </p>
    </>
  );
}

function ExposureCard({ title, icon, data, showGuide = false }: { title: string; icon: React.ReactNode; data: Window; showGuide?: boolean }) {
  const sugar = useCountUp(data.hiddenSugarGrams);
  const processed = useCountUp(data.ultraProcessedCount);
  const allergens = useCountUp(data.allergenFlagCount);
  const percent = Math.min(100, Math.round((data.hiddenSugarGrams / DAILY_SUGAR_GUIDE) * 100));

  return (
    <div className="exposure__card" data-reveal>
      <div className="exposure__head">
        {icon}
        <h3>{title}</h3>
      </div>
      <div className="metrics">
        <div className="metric metric--sugar">
          <Candy size={18} aria-hidden="true" />
          <strong>
            {sugar}
            <small>g</small>
          </strong>
          <span>Est. added sugar</span>
        </div>
        <div className="metric metric--processed">
          <Factory size={18} aria-hidden="true" />
          <strong>{processed}</strong>
          <span>Ultra-processed scans</span>
        </div>
        <div className="metric metric--allergen">
          <ShieldAlert size={18} aria-hidden="true" />
          <strong>{allergens}</strong>
          <span>Allergen flags</span>
        </div>
      </div>
      {showGuide && (
        <div className="guide">
          <div className="guide__labels">
            <span>Sugar vs. a 50 g daily guide</span>
            <b>{percent}%</b>
          </div>
          <div className="guide__track">
            <div
              className={`guide__fill${percent >= 100 ? " guide__fill--over" : percent >= 60 ? " guide__fill--warn" : ""}`}
              style={{ width: `${Math.max(2, percent)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
