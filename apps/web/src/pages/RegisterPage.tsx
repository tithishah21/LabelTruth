import { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { API_BASE } from "../lib/api";
import { AuthLayout, FormError, NETWORK_ERROR, PasswordField, Requirement } from "./AuthLayout";

interface RegisterProps {
  onRegisterSuccess: (token: string, userId: string, fullName: string | null) => void;
  onSwitchToLogin: () => void;
}

export function RegisterPage({ onRegisterSuccess, onSwitchToLogin }: RegisterProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const longEnough = password.length >= 8;
  const matches = confirmPassword.length > 0 && password === confirmPassword;
  const showMismatch = confirmPassword.length > 0 && !matches;

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (!longEnough) {
      setError("Your password needs at least 8 characters.");
      return;
    }
    if (!matches) {
      setError("The two passwords don't match.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, fullName: fullName.trim() || undefined }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Sign-up failed. Please try again.");
        setIsLoading(false);
        return;
      }
      onRegisterSuccess(data.token, data.userId, fullName.trim() || null);
    } catch {
      setError(NETWORK_ERROR);
      setIsLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Free. Next you can add allergies or a diet so every scan is personal."
      footer={
        <>
          Already have an account?{" "}
          <button type="button" className="link-button" onClick={onSwitchToLogin}>
            Log in
          </button>
        </>
      }
    >
      <form onSubmit={handleRegister} className="form-stack">
        <FormError message={error} />

        <div className="field">
          <label htmlFor="full-name">
            Name <span className="field__optional">optional</span>
          </label>
          <input
            id="full-name"
            type="text"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="What should we call you?"
            autoComplete="name"
            autoFocus
            disabled={isLoading}
          />
        </div>

        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
            disabled={isLoading}
          />
        </div>

        <div>
          <PasswordField
            id="password"
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            disabled={isLoading}
            describedBy="password-rules"
          />
          <ul className="requirements" id="password-rules">
            <Requirement met={longEnough}>At least 8 characters</Requirement>
          </ul>
        </div>

        <div>
          <PasswordField
            id="confirm"
            label="Confirm password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            disabled={isLoading}
            describedBy="confirm-hint"
            invalid={showMismatch}
          />
          <p id="confirm-hint" className={showMismatch ? "field__hint field__hint--error" : "field__hint"} aria-live="polite">
            {showMismatch ? "Passwords don't match yet." : matches ? "Passwords match." : "\u00a0"}
          </p>
        </div>

        <button type="submit" className="btn btn--primary btn--block" disabled={isLoading}>
          {isLoading ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <UserPlus size={18} aria-hidden="true" />}
          {isLoading ? "Creating account..." : "Create account"}
        </button>
      </form>
    </AuthLayout>
  );
}
