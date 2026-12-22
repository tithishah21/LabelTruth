import { useRef, useState } from "react";
import { Camera, CheckCircle2, ImageUp, Loader2, RotateCcw, ScanLine, TriangleAlert, Wand2, X } from "lucide-react";

export type OcrState = "idle" | "reading" | "success" | "error";

interface ScanCardProps {
  labelText: string;
  onLabelTextChange: (value: string) => void;
  imagePreview: string | null;
  ocrState: OcrState;
  ocrMessage: string;
  isAnalyzing: boolean;
  onFile: (file: File) => void;
  onAnalyze: () => void;
  onSample: () => void;
  onClear: () => void;
}

export function ScanCard({
  labelText,
  onLabelTextChange,
  imagePreview,
  ocrState,
  ocrMessage,
  isAnalyzing,
  onFile,
  onAnalyze,
  onSample,
  onClear,
}: ScanCardProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const busy = ocrState === "reading" || isAnalyzing;

  function takeFile(files: FileList | null) {
    const file = files?.[0];
    if (file && file.type.startsWith("image/")) onFile(file);
  }

  const StatusIcon =
    ocrState === "reading" ? Loader2 : ocrState === "success" ? CheckCircle2 : ocrState === "error" ? TriangleAlert : ScanLine;

  return (
    <div className="scan-card" id="scan" data-reveal>
      <div className="scan-card__head">
        <div>
          <span className="eyebrow">Step 1</span>
          <h2>Add a label</h2>
        </div>
        {(imagePreview || labelText) && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClear} disabled={busy}>
            <RotateCcw size={15} aria-hidden="true" />
            Start over
          </button>
        )}
      </div>

      <div
        className={`dropzone${isDragging ? " dropzone--active" : ""}${imagePreview ? " dropzone--filled" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          takeFile(event.dataTransfer.files);
        }}
      >
        {imagePreview ? (
          <>
            <img src={imagePreview} alt="Your uploaded label" />
            {ocrState === "reading" && <span className="scanline" aria-hidden="true" />}
            <button
              type="button"
              className="dropzone__change"
              onClick={() => fileInput.current?.click()}
              disabled={busy}
            >
              <ImageUp size={16} aria-hidden="true" />
              Change photo
            </button>
          </>
        ) : (
          <button type="button" className="dropzone__empty" onClick={() => fileInput.current?.click()} disabled={busy}>
            <span className="dropzone__icon" aria-hidden="true">
              <ImageUp size={28} />
            </span>
            <strong>Drop a photo of the ingredient list</strong>
            <span>or click to choose a file · JPG, PNG, HEIC</span>
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="visually-hidden"
          tabIndex={-1}
          aria-label="Upload label image"
          onChange={(event) => {
            takeFile(event.target.files);
            event.target.value = "";
          }}
        />
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            takeFile(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      <div className="scan-card__quick">
        <button type="button" className="btn btn--outline btn--sm show-touch" onClick={() => cameraInput.current?.click()} disabled={busy}>
          <Camera size={16} aria-hidden="true" />
          Take a photo
        </button>
        <button type="button" className="btn btn--outline btn--sm" onClick={onSample} disabled={busy}>
          <Wand2 size={16} aria-hidden="true" />
          Try a sample label
        </button>
      </div>

      {ocrState !== "idle" && (
        <div className={`status status--${ocrState}`} role="status" aria-live="polite">
          <StatusIcon size={18} className={ocrState === "reading" ? "spin" : undefined} aria-hidden="true" />
          <span>{ocrMessage}</span>
        </div>
      )}

      <div className="field">
        <div className="field__label-row">
          <label htmlFor="ingredients">Ingredient text</label>
          {labelText && (
            <button type="button" className="link-button link-button--muted" onClick={() => onLabelTextChange("")} disabled={busy}>
              <X size={14} aria-hidden="true" /> Clear
            </button>
          )}
        </div>
        <textarea
          id="ingredients"
          className="mono"
          value={labelText}
          onChange={(event) => onLabelTextChange(event.target.value)}
          rows={6}
          placeholder="Or paste it here, e.g. Ingredients: wheat flour, sugar, palm oil, emulsifier (soy lecithin)…"
          aria-describedby="ingredients-hint"
        />
        <p className="field__hint" id="ingredients-hint">
          The photo's text lands here. Fix any misread words before analyzing.
        </p>
      </div>

      <button type="button" className="btn btn--primary btn--block btn--lg" onClick={onAnalyze} disabled={busy || !labelText.trim()}>
        {isAnalyzing ? <Loader2 size={20} className="spin" aria-hidden="true" /> : <ScanLine size={20} aria-hidden="true" />}
        {isAnalyzing ? "Analyzing..." : "Analyze label"}
      </button>
    </div>
  );
}
