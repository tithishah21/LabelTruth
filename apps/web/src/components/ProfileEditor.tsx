import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Lock, Save, X } from "lucide-react";
import { API_BASE } from "../lib/api";
import { ALLERGEN_OPTIONS, DIET_TYPES, MEDICAL_CONDITIONS, type ProfileSummary } from "../lib/types";
import { FormError } from "../pages/AuthLayout";

interface ProfileEditorProps {
  token: string;
  isOnboarding?: boolean;
  onClose: () => void;
  onProfileSaved: (profile: ProfileSummary) => void;
}

export function ProfileEditor({ token, isOnboarding = false, onClose, onProfileSaved }: ProfileEditorProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const [fullName, setFullName] = useState("");
  const [allergies, setAllergies] = useState<string[]>([]);
  const [condition, setCondition] = useState<string | null>(null);
  const [diet, setDiet] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/profile`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (cancelled) return;
        setFullName(data.fullName || "");
        setAllergies(data.allergies || []);
        setCondition(data.medicalCondition || null);
        setDiet(data.dietType || null);
      })
      .catch(() => !cancelled && setError("We couldn't load your profile. You can still fill it in and save."))
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Close on Escape, keep focus inside the dialog, and restore focus afterwards.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.classList.add("no-scroll");
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  useEffect(() => {
    if (!isLoading) dialogRef.current?.querySelector<HTMLElement>("input")?.focus();
  }, [isLoading]);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    try {
      const response = await fetch(`${API_BASE}/api/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fullName, allergies, medicalCondition: condition, dietType: diet }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      onProfileSaved({
        fullName: data.fullName || null,
        allergies: data.allergies || allergies,
        medicalCondition: data.medicalCondition ?? condition,
        dietType: data.dietType ?? diet,
      });
      setSaved(true);
      window.setTimeout(onClose, 700);
    } catch {
      setError("Saving failed. Please try again.");
      setIsSaving(false);
    }
  }

  function toggleAllergy(id: string) {
    setAllergies((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <div className="modal" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal__dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title" ref={dialogRef}>
        <div className="modal__head">
          <div>
            <span className="eyebrow">{isOnboarding ? "Welcome! One last step" : "Health profile"}</span>
            <h2 id="profile-title">{isOnboarding ? "What should we watch for?" : "Your health profile"}</h2>
            <p className="muted">
              {isOnboarding
                ? "Pick anything that applies. You can skip this and change it any time."
                : "Every scan is checked against these. Change them whenever you like."}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {isLoading ? (
          <div className="modal__loading">
            <Loader2 size={22} className="spin" aria-hidden="true" /> Loading your profile...
          </div>
        ) : (
          <form onSubmit={handleSave} className="form-stack">
            <FormError message={error} />

            <div className="field">
              <label htmlFor="profile-name">Name</label>
              <input
                id="profile-name"
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Your name"
                autoComplete="name"
              />
            </div>

            <fieldset className="choice-group">
              <legend>
                Allergies <span className="field__optional">pick any</span>
              </legend>
              <div className="choice-grid">
                {ALLERGEN_OPTIONS.map((option) => {
                  const checked = allergies.includes(option.id);
                  return (
                    <label key={option.id} className={`choice${checked ? " choice--on" : ""}`}>
                      <input type="checkbox" checked={checked} onChange={() => toggleAllergy(option.id)} />
                      <span className="choice__box" aria-hidden="true">
                        <Check size={13} />
                      </span>
                      {option.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <SingleChoice legend="Health condition" name="condition" options={MEDICAL_CONDITIONS} value={condition} onChange={setCondition} />
            <SingleChoice legend="Diet" name="diet" options={DIET_TYPES} value={diet} onChange={setDiet} />

            <p className="privacy">
              <Lock size={14} aria-hidden="true" />
              Stored with your account only. Never shared, and never sent to the AI.
            </p>

            <div className="modal__actions">
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                {isOnboarding ? "Skip for now" : "Cancel"}
              </button>
              <button type="submit" className="btn btn--primary" disabled={isSaving}>
                {saved ? (
                  <Check size={18} aria-hidden="true" />
                ) : isSaving ? (
                  <Loader2 size={18} className="spin" aria-hidden="true" />
                ) : (
                  <Save size={18} aria-hidden="true" />
                )}
                {saved ? "Saved" : isSaving ? "Saving..." : "Save profile"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface SingleChoiceProps {
  legend: string;
  name: string;
  options: { id: string; label: string }[];
  value: string | null;
  onChange: (value: string | null) => void;
}

function SingleChoice({ legend, name, options, value, onChange }: SingleChoiceProps) {
  return (
    <fieldset className="choice-group">
      <legend>
        {legend} <span className="field__optional">optional</span>
      </legend>
      <div className="segmented">
        {[{ id: "", label: "None" }, ...options].map((option) => {
          const checked = (value ?? "") === option.id;
          return (
            <label key={option.id || "none"} className={`segmented__item${checked ? " segmented__item--on" : ""}`}>
              <input type="radio" name={name} checked={checked} onChange={() => onChange(option.id || null)} />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
