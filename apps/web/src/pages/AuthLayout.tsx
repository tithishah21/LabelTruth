import { useState, type ReactNode } from "react";
import { AlertCircle, Check, Eye, EyeOff, ScanLine, ShieldCheck, Sparkles } from "lucide-react";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

/** Two-panel layout shared by the log-in and sign-up pages. */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="auth-page">
      <aside className="auth-brand" aria-hidden="true">
        <div className="auth-brand__logo">LABEL*TRUTH</div>
        <div className="auth-brand__pitch">
          <h2>
            No cap.
            <br />
            Just <em>clarity.</em>
          </h2>
          <p>Snap an ingredient list and get a plain-English breakdown in seconds.</p>
        </div>

        <div className="auth-brand__sample">
          <div className="facts-mini">
            <div className="facts-mini__title">Label Facts</div>
            <div className="facts-mini__sub">Choco Crunch Cookies, 150 g</div>
            <div className="facts-mini__rule" />
            <div className="facts-mini__row facts-mini__row--strong">
              <span>Rating</span>
              <span className="pill pill--red">High concern</span>
            </div>
            <div className="facts-mini__row">
              <span>Sugars</span>
              <b>3</b>
            </div>
            <div className="facts-mini__row">
              <span>Additives</span>
              <b>3</b>
            </div>
            <div className="facts-mini__row">
              <span>Allergens</span>
              <b>Milk, Soy, Wheat</b>
            </div>
            <div className="facts-mini__rule facts-mini__rule--thin" />
            <div className="facts-mini__note">Sugar is the 2nd ingredient.</div>
          </div>
        </div>

        <ul className="auth-brand__points">
          <li>
            <ScanLine size={18} /> AI reads blurry, tilted label photos
          </li>
          <li>
            <Sparkles size={18} /> Spots every name for sugar, E-numbers and allergens
          </li>
          <li>
            <ShieldCheck size={18} /> Flags what matters for your own health profile
          </li>
        </ul>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-card__logo">LABEL*TRUTH</div>
          <h1>{title}</h1>
          <p className="auth-card__subtitle">{subtitle}</p>
          {children}
          <div className="auth-card__footer">{footer}</div>
        </div>
      </main>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="alert alert--error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  disabled?: boolean;
  describedBy?: string;
  invalid?: boolean;
}

export function PasswordField({ id, label, value, onChange, autoComplete, disabled, describedBy, invalid }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-with-action">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          required
          disabled={disabled}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
        />
        <button
          type="button"
          className="input-action"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

export function Requirement({ met, children }: { met: boolean; children: ReactNode }) {
  return (
    <li className={met ? "requirement requirement--met" : "requirement"}>
      <Check size={14} aria-hidden="true" />
      {children}
      <span className="visually-hidden">{met ? " (done)" : " (not yet)"}</span>
    </li>
  );
}

export const NETWORK_ERROR = "We can't reach the LabelTruth server right now. Check that the API is running and try again.";
