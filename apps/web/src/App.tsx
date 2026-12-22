import { useEffect, useState } from "react";
import { analyzeIngredientText, type ScanAnalysis } from "@labeltruth/shared";
import { Bot, Candy, FlaskConical, ShieldAlert, SlidersHorizontal } from "lucide-react";
import { ExposureDashboard } from "./components/ExposureDashboard";
import { Marquee } from "./components/Marquee";
import { PhotoTips, RecentScans } from "./components/RecentScans";
import { FaqSection } from "./components/FaqSection";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { ProfileEditor } from "./components/ProfileEditor";
import { ResultsView } from "./components/ResultsView";
import { ScanCard, type OcrState } from "./components/ScanCard";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { API_BASE } from "./lib/api";
import { readLabel } from "./lib/ocr";
import { sampleLabel } from "./lib/sampleLabel";
import { HERO_COLLAGE, HERO_COLLAGE_ALT } from "./lib/heroImage";
import { useScrollReveal } from "./lib/useScrollReveal";
import {
  ALLERGEN_OPTIONS,
  DIET_TYPES,
  MEDICAL_CONDITIONS,
  labelFor,
  type PersonalizedAnalysis,
  type ProfileSummary,
} from "./lib/types";

type AuthState = "login" | "register" | "app";

export function App() {
  // ---------------------------------------------------------------- auth
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("token"));
  const [userId, setUserId] = useState<string | null>(() => localStorage.getItem("userId"));
  const [authState, setAuthState] = useState<AuthState>(() => (token && userId ? "app" : "login"));
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [isOnboarding, setIsOnboarding] = useState(false);

  // ---------------------------------------------------------------- scan
  const [labelText, setLabelText] = useState("");
  const [analysis, setAnalysis] = useState<ScanAnalysis | null>(null);
  const [personalized, setPersonalized] = useState<PersonalizedAnalysis>({});
  const [currentScanId, setCurrentScanId] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [ocrState, setOcrState] = useState<OcrState>("idle");
  const [ocrMessage, setOcrMessage] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [exposureVersion, setExposureVersion] = useState(0);

  useEffect(() => {
    if (token && userId) setAuthState("app");
    else setAuthState((current) => (current === "register" ? "register" : "login"));
  }, [token, userId]);

  useScrollReveal(authState === "app", analysis);

  // Paste a screenshot anywhere on the page to scan it.
  useEffect(() => {
    if (authState !== "app") return;
    function onPaste(event: ClipboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")) return;
      const file = [...(event.clipboardData?.files ?? [])].find((item) => item.type.startsWith("image/"));
      if (file) {
        event.preventDefault();
        void handleFile(file);
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState, token]);

  useEffect(() => {
    if (token) void loadProfile(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function loadProfile(currentToken: string) {
    try {
      const response = await fetch(`${API_BASE}/api/profile`, { headers: { Authorization: `Bearer ${currentToken}` } });
      if (response.status === 401) {
        handleLogout(); // expired session
        return;
      }
      if (!response.ok) return;
      const data = await response.json();
      setProfile({
        fullName: data.fullName || null,
        allergies: data.allergies || [],
        medicalCondition: data.medicalCondition || null,
        dietType: data.dietType || null,
      });
    } catch {
      // Offline: the app still works, just without personalization details.
    }
  }

  function handleLoginSuccess(newToken: string, newUserId: string) {
    localStorage.setItem("token", newToken);
    localStorage.setItem("userId", newUserId);
    setToken(newToken);
    setUserId(newUserId);
    setAuthState("app");
  }

  function handleRegisterSuccess(newToken: string, newUserId: string) {
    handleLoginSuccess(newToken, newUserId);
    setIsOnboarding(true);
    setShowProfileEditor(true);
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("userId");
    localStorage.removeItem("fullName");
    setToken(null);
    setUserId(null);
    setProfile(null);
    setShowProfileEditor(false);
    setAuthState("login");
    clearScan();
  }

  // ---------------------------------------------------------------- scanning

  function clearScan() {
    setLabelText("");
    setAnalysis(null);
    setPersonalized({});
    setCurrentScanId(null);
    setImagePreview(null);
    setOcrState("idle");
    setOcrMessage("");
  }

  async function openSavedScan(scanId: string) {
    if (!token) return;
    try {
      const response = await fetch(`${API_BASE}/api/scans/${scanId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) return;
      const data = await response.json();
      clearScan();
      setLabelText(data.labelText);
      setAnalysis(data.generic);
      setPersonalized(
        data.personalized
          ? {
              score: data.personalized.score,
              rating: data.personalized.rating,
              verdict: data.personalized.verdict,
              profileMatches: data.personalized.profileMatches ?? undefined,
            }
          : {}
      );
      setCurrentScanId(data.id);
      scrollToResults();
    } catch (error) {
      console.error("Could not open saved scan:", error);
    }
  }

  async function runAnalysis(textOverride?: string, options: { scroll?: boolean } = {}) {
    const text = (textOverride ?? labelText).trim();
    if (!text) return;

    setIsAnalyzing(true);
    try {
      if (!token) throw new Error("Not logged in");
      const response = await fetch(`${API_BASE}/api/scans/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ labelText: text }),
      });
      if (response.status === 401) {
        handleLogout();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Analysis failed");
      setAnalysis(data.generic);
      setPersonalized(data.personalized || {});
      setCurrentScanId(data.scanId ?? null);
      setExposureVersion((version) => version + 1);
    } catch (error) {
      // Server unreachable: fall back to the same rules, run in the browser.
      console.error("Analysis failed, using offline rules:", error);
      setAnalysis(analyzeIngredientText(text));
      setPersonalized({});
      setCurrentScanId(null);
    } finally {
      setIsAnalyzing(false);
      if (options.scroll !== false) scrollToResults();
    }
  }

  async function handleFile(file: File) {
    setImagePreview(URL.createObjectURL(file));
    setAnalysis(null);
    setPersonalized({});
    setCurrentScanId(null);
    setOcrState("reading");
    setOcrMessage("Reading the ingredient list...");

    try {
      const result = await readLabel(file, setOcrMessage);
      if (!result) {
        setOcrState("error");
        setOcrMessage("We couldn't find an ingredient list. Try a closer, sharper photo of just the ingredients, or type them in.");
        return;
      }
      setLabelText(result.text);
      setOcrState("success");
      const reader = result.source === "ai" ? "Read with AI" : "Read on this device";
      const caution = result.confidence < 70 ? " Some words may be off, so give the text a quick check." : "";
      setOcrMessage(`${reader}.${caution}`);
      await runAnalysis(result.text);
    } catch (error) {
      console.error(error);
      setOcrState("error");
      setOcrMessage("We couldn't open that image. You can still paste the ingredients below.");
    }
  }

  function loadSample() {
    clearScan();
    setLabelText(sampleLabel);
    void runAnalysis(sampleLabel);
  }

  function scrollToResults() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      document.getElementById("results")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    );
  }

  // ---------------------------------------------------------------- render

  if (authState === "login") {
    return <LoginPage onLoginSuccess={handleLoginSuccess} onSwitchToRegister={() => setAuthState("register")} />;
  }
  if (authState === "register") {
    return <RegisterPage onRegisterSuccess={handleRegisterSuccess} onSwitchToLogin={() => setAuthState("login")} />;
  }

  const firstName = profile?.fullName?.trim().split(/\s+/)[0];
  const profileChips = profile
    ? [
        ...profile.allergies.map((id) => `${labelFor(ALLERGEN_OPTIONS, id)} allergy`),
        ...(profile.medicalCondition ? [labelFor(MEDICAL_CONDITIONS, profile.medicalCondition)] : []),
        ...(profile.dietType ? [labelFor(DIET_TYPES, profile.dietType)] : []),
      ]
    : [];

  return (
    <div className="app" id="top">
      <a className="skip-link" href="#scan">
        Skip to scanner
      </a>
      <Header fullName={profile?.fullName ?? null} onEditProfile={() => setShowProfileEditor(true)} onLogout={handleLogout} />

      <main>
        <section className="hero">
          <div className="hero__copy">
            <span className="eyebrow reveal-load" style={{ animationDelay: "0ms" }}>
              {firstName ? `Hey ${firstName} · ` : ""}Ingredient label decoder
            </span>
            <h1 className="hero__title">
              <span className="reveal-load" style={{ animationDelay: "80ms" }}>No cap, just</span>
              <em className="hero-accent reveal-load" style={{ animationDelay: "200ms" }}>
                Clarity
              </em>
            </h1>
            <p className="hero__lede reveal-load" style={{ animationDelay: "320ms" }}>
              Snap the ingredient list on any packet. LabelTruth finds every sugar, additive, allergen and
              processing marker, and explains each one in plain English.
            </p>

            <ul className="hero__checks reveal-load" style={{ animationDelay: "420ms" }}>
              <li>
                <Candy size={17} aria-hidden="true" /> 100+ names for sugar
              </li>
              <li>
                <FlaskConical size={17} aria-hidden="true" /> E-numbers decoded
              </li>
              <li>
                <ShieldAlert size={17} aria-hidden="true" /> 14 major allergens
              </li>
              <li>
                <Bot size={17} aria-hidden="true" /> AI for the rest
              </li>
            </ul>

            <div className="hero__actions reveal-load" style={{ animationDelay: "520ms" }}>
              <a className="btn-brutal btn-brutal--orange" href="#scan">
                Scan a label
              </a>
              <button className="btn-brutal btn-brutal--outline" type="button" onClick={loadSample}>
                Try a sample
              </button>
            </div>
          </div>

          <div className="hero__visual">
            <div className="hero-collage" role="img" aria-label={HERO_COLLAGE_ALT}>
              {HERO_COLLAGE.map((image, index) => (
                <img
                  key={image.src}
                  className="hero-collage__photo"
                  src={image.src}
                  alt=""
                  style={{ objectPosition: image.objectPosition, animationDelay: `${150 + index * 110}ms` }}
                />
              ))}
            </div>
            <span className="hero-badge hero-badge--tl">#CleanLabel</span>
            <span className="hero-badge hero-badge--tr">Lowkey Fire</span>
            <span className="hero-badge hero-badge--circle">
              <span>Fresh scan every day</span>
            </span>
          </div>
        </section>

        <Marquee />

        <section className="section scan-section" aria-label="Scanner">
          <ScanCard
            labelText={labelText}
            onLabelTextChange={setLabelText}
            imagePreview={imagePreview}
            ocrState={ocrState}
            ocrMessage={ocrMessage}
            isAnalyzing={isAnalyzing}
            onFile={(file) => void handleFile(file)}
            onAnalyze={() => void runAnalysis()}
            onSample={loadSample}
            onClear={clearScan}
          />

          <div className="scan-side">
            <div className="profile-card" data-reveal>
              <div className="profile-card__head">
                <span className="eyebrow">Personalized for</span>
                <button type="button" className="link-button" onClick={() => setShowProfileEditor(true)}>
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  {profileChips.length > 0 ? "Edit" : "Set up"}
                </button>
              </div>
              {profileChips.length > 0 ? (
                <div className="pill-row">
                  {profileChips.map((chip) => (
                    <span className="pill" key={chip}>
                      {chip}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="muted">No allergies, condition or diet set yet. Add them and every scan flags what matters to you.</p>
              )}
            </div>
            <RecentScans token={token!} refreshKey={exposureVersion} activeScanId={currentScanId} onOpen={(id) => void openSavedScan(id)} />
            <PhotoTips />
          </div>
        </section>

        <ResultsView
          analysis={analysis}
          personalized={personalized}
          profile={profile}
          scanId={currentScanId}
          token={token!}
          onEditProfile={() => setShowProfileEditor(true)}
        />

        <section className="section section--band" id="tracking" aria-labelledby="tracking-title">
          <div className="section__head">
            <span className="eyebrow">Step 3</span>
            <h2 id="tracking-title">Your exposure</h2>
            <p>Running totals from everything you've scanned today and this week.</p>
          </div>
          <ExposureDashboard token={token!} refreshKey={exposureVersion} />
        </section>

        <FaqSection />
      </main>

      <Footer />

      {showProfileEditor && (
        <ProfileEditor
          token={token!}
          isOnboarding={isOnboarding}
          onClose={() => {
            setShowProfileEditor(false);
            setIsOnboarding(false);
          }}
          onProfileSaved={(saved) => {
            setProfile(saved);
            if (saved.fullName) localStorage.setItem("fullName", saved.fullName);
            else localStorage.removeItem("fullName");
            // Re-score the current label against the updated profile.
            if (analysis && labelText.trim()) void runAnalysis(undefined, { scroll: false });
          }}
        />
      )}
    </div>
  );
}
