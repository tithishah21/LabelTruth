import type { IngredientFinding, RatingLevel } from "@labeltruth/shared";

export interface ProfileMatch {
  allergen: string;
  matchedIngredients: string[];
}

export interface PersonalizedAnalysis {
  score?: number;
  rating?: RatingLevel;
  verdict?: string;
  findings?: IngredientFinding[];
  profileMatches?: ProfileMatch[];
}

export interface ProfileSummary {
  fullName: string | null;
  allergies: string[];
  medicalCondition: string | null;
  dietType: string | null;
}

export const ALLERGEN_OPTIONS = [
  { id: "milk", label: "Milk / dairy" },
  { id: "eggs", label: "Eggs" },
  { id: "peanuts", label: "Peanuts" },
  { id: "tree-nuts", label: "Tree nuts" },
  { id: "wheat", label: "Wheat / gluten" },
  { id: "soy", label: "Soy" },
  { id: "fish", label: "Fish" },
  { id: "shellfish", label: "Shellfish" },
  { id: "sesame", label: "Sesame" },
  { id: "mustard", label: "Mustard" },
];

export const MEDICAL_CONDITIONS = [
  { id: "diabetes", label: "Diabetes" },
  { id: "hypertension", label: "High blood pressure" },
];

export const DIET_TYPES = [
  { id: "vegan", label: "Vegan" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "gluten-free", label: "Gluten-free" },
  { id: "low-sodium", label: "Low-sodium" },
];

export function labelFor(options: { id: string; label: string }[], id: string | null | undefined): string {
  return options.find((option) => option.id === id)?.label ?? id ?? "";
}

export const RATING_LABEL: Record<RatingLevel, string> = {
  green: "Low concern",
  yellow: "Worth a look",
  red: "High concern",
};
