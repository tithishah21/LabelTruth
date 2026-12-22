import { LogOut, SlidersHorizontal, UserRound } from "lucide-react";

interface HeaderProps {
  fullName: string | null;
  onEditProfile: () => void;
  onLogout: () => void;
}

export function Header({ fullName, onEditProfile, onLogout }: HeaderProps) {
  const firstName = fullName?.trim().split(/\s+/)[0] ?? "";
  const initial = firstName[0]?.toUpperCase();

  return (
    <header className="site-header">
      <a className="site-logo" href="#top" aria-label="LabelTruth, back to top">
        LABEL<span>*</span>TRUTH
      </a>

      <nav className="site-nav" aria-label="Sections">
        <a href="#scan">Scan</a>
        <a href="#results">Results</a>
        <a href="#tracking">Tracking</a>
        <a href="#faq">FAQ</a>
      </nav>

      <div className="user-menu">
        <button type="button" className="user-chip" onClick={onEditProfile} title="Edit your health profile">
          <span className="user-chip__avatar" aria-hidden="true">
            {initial ?? <UserRound size={16} />}
          </span>
          <span className="user-chip__name">{firstName || "Your profile"}</span>
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span className="visually-hidden">: edit health profile</span>
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onLogout}>
          <LogOut size={16} aria-hidden="true" />
          <span className="hide-sm">Log out</span>
        </button>
      </div>
    </header>
  );
}
