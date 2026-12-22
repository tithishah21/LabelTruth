import { extractIngredientSection } from "@labeltruth/shared";
import { createWorker, PSM, type Worker } from "tesseract.js";
import { API_BASE } from "./api";

export type OcrSource = "ai" | "device";

export interface OcrResult {
  text: string;
  source: OcrSource;
  /** 0-100. AI readings map high/medium/low to 95/75/50. */
  confidence: number;
}

/**
 * Read the ingredient list from a label photo.
 * 1. Ask the API (Gemini vision). Most accurate, and the same photo always gives the same text.
 * 2. If the API or AI is unavailable, run Tesseract in the browser on a cleaned-up copy of the image.
 */
export async function readLabel(file: File, onStatus: (message: string) => void): Promise<OcrResult | null> {
  const image = await loadImage(file);

  onStatus("Reading the label with AI...");
  const aiResult = await readWithAi(image);
  if (aiResult) return aiResult;

  onStatus("AI reader unavailable. Reading on this device (this can take a few seconds)...");
  return readOnDevice(image);
}

// ------------------------------------------------------------------ AI path

async function readWithAi(image: HTMLImageElement): Promise<OcrResult | null> {
  try {
    // Keep uploads small and fast: long side 2000px is plenty for label text.
    const dataUrl = drawScaled(image, 2000, 2000).toDataURL("image/jpeg", 0.9);
    const response = await fetch(`${API_BASE}/api/ocr`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: dataUrl }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { found: boolean; text: string; confidence: "high" | "medium" | "low" };
    if (!data.found || !data.text.trim()) return null;
    return {
      text: data.text,
      source: "ai",
      confidence: data.confidence === "high" ? 95 : data.confidence === "medium" ? 75 : 50,
    };
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ on-device path

let workerPromise: Promise<Worker> | null = null;

function getWorker(): Promise<Worker> {
  workerPromise ??= createWorker("eng").then(async (worker) => {
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.AUTO,
      preserve_interword_spaces: "1",
    });
    return worker;
  });
  return workerPromise;
}

async function readOnDevice(image: HTMLImageElement): Promise<OcrResult | null> {
  const worker = await getWorker();

  // Try the cleaned-up (binarized) image first; if Tesseract is unsure, also try
  // the plain grayscale version and keep whichever it is more confident about.
  const variants = [preprocess(image, true), preprocess(image, false)];
  let best: { text: string; confidence: number } | null = null;

  for (const canvas of variants) {
    const { data } = await worker.recognize(canvas, { rotateAuto: true });
    const text = extractIngredientSection(data.text);
    if (text && (!best || data.confidence > best.confidence)) {
      best = { text, confidence: data.confidence };
    }
    if (best && best.confidence >= 80) break;
  }

  return best ? { text: best.text, source: "device", confidence: Math.round(best.confidence) } : null;
}

/**
 * Make text easier for Tesseract: scale so letters are ~30px tall, grayscale,
 * stretch contrast, and optionally convert to pure black and white (Otsu threshold).
 * Light text on a dark background is inverted.
 */
function preprocess(image: HTMLImageElement, binarize: boolean): HTMLCanvasElement {
  const longSide = Math.max(image.naturalWidth, image.naturalHeight);
  const target = Math.min(3000, Math.max(1800, longSide));
  const canvas = drawScaled(image, target, target, longSide < target);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const data = pixels.data;

  const gray = new Uint8ClampedArray(data.length / 4);
  const histogram = new Array<number>(256).fill(0);
  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const value = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    gray[p] = value;
    histogram[value] += 1;
  }

  // Contrast stretch between the 2nd and 98th percentile.
  const low = percentile(histogram, gray.length, 0.02);
  const high = Math.max(low + 1, percentile(histogram, gray.length, 0.98));
  const stretched = new Uint8ClampedArray(gray.length);
  const stretchedHistogram = new Array<number>(256).fill(0);
  for (let p = 0; p < gray.length; p += 1) {
    const value = Math.max(0, Math.min(255, Math.round(((gray[p] - low) * 255) / (high - low))));
    stretched[p] = value;
    stretchedHistogram[value] += 1;
  }

  const threshold = otsu(stretchedHistogram, stretched.length);
  const darkCount = stretchedHistogram.slice(0, threshold).reduce((sum, count) => sum + count, 0);
  const invert = darkCount > stretched.length / 2; // mostly dark: light text on dark background

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    let value = binarize ? (stretched[p] > threshold ? 255 : 0) : stretched[p];
    if (invert) value = 255 - value;
    data[i] = data[i + 1] = data[i + 2] = value;
    data[i + 3] = 255;
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

function percentile(histogram: number[], total: number, fraction: number): number {
  let seen = 0;
  for (let value = 0; value < 256; value += 1) {
    seen += histogram[value];
    if (seen >= total * fraction) return value;
  }
  return 255;
}

function otsu(histogram: number[], total: number): number {
  let sum = 0;
  for (let value = 0; value < 256; value += 1) sum += value * histogram[value];
  let sumBackground = 0;
  let weightBackground = 0;
  let bestThreshold = 127;
  let bestVariance = 0;
  for (let value = 0; value < 256; value += 1) {
    weightBackground += histogram[value];
    if (weightBackground === 0) continue;
    const weightForeground = total - weightBackground;
    if (weightForeground === 0) break;
    sumBackground += value * histogram[value];
    const meanBackground = sumBackground / weightBackground;
    const meanForeground = (sum - sumBackground) / weightForeground;
    const variance = weightBackground * weightForeground * (meanBackground - meanForeground) ** 2;
    if (variance > bestVariance) {
      bestVariance = variance;
      bestThreshold = value;
    }
  }
  return bestThreshold;
}

// ------------------------------------------------------------------ image helpers

function drawScaled(image: HTMLImageElement, maxWidth: number, maxHeight: number, allowUpscale = false): HTMLCanvasElement {
  const ratio = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
  const scale = allowUpscale ? ratio : Math.min(1, ratio);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff"; // transparent PNGs/SVGs become white, not black
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This file could not be opened as an image."));
    };
    image.src = url;
  });
}
