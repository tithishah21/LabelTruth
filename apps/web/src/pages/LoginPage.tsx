import { useState } from "react";
import { Loader2, LogIn } from "lucide-react";
import { API_BASE } from "../lib/api";
import { AuthLayout, FormError, NETWORK_ERROR, PasswordField } from "./AuthLayout";

interface LoginProps {
  onLoginSuccess: (token: string, userId: string) => void;
  onSwitchToRegister: () => void;
}

export function LoginPage({ onLoginSuccess, onSwitchToRegister }: LoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Login failed. Please try again.");
        setIsLoading(false);
        return;
      }
      onLoginSuccess(data.token, data.userId);
    } catch {
      setError(NETWORK_ERROR);
      setIsLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to scan labels and see results tuned to your health profile."
      footer={
        <>
          New to LabelTruth?{" "}
          <button type="button" className="link-button" onClick={onSwitchToRegister}>
            Create an account
          </button>
        </>
      }
    >
      <form onSubmit={handleLogin} className="form-stack" noValidate={false}>
        <FormError message={error} />

        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            autoFocus
            required
            disabled={isLoading}
          />
        </div>

        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          disabled={isLoading}
        />

        <button type="submit" className="btn btn--primary btn--block" disabled={isLoading}>
          {isLoading ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <LogIn size={18} aria-hidden="true" />}
          {isLoading ? "Logging in..." : "Log in"}
        </button>
      </form>
    </AuthLayout>
  );
}
