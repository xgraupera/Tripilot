export const CATEGORY_LABEL_KEYS: Record<string, string> = {
  Flights: "flights",
  Accommodation: "accommodation",
  "Internal Transport": "internal_transport",
  Health: "health",
  Insurance: "health",
  Documentation: "documentation",
  Visa: "documentation",
  Activities: "activities",
  Meals: "meals",
  "Technology/SIM": "technology_sim",
  SIM: "technology_sim",
  Others: "others",
};

export const DEFAULT_BUDGET_CATEGORIES = [
  "Flights",
  "Accommodation",
  "Internal Transport",
  "Health",
  "Documentation",
  "Activities",
  "Meals",
  "Technology/SIM",
  "Others",
] as const;

export function getCategoryLabel(
  category: string,
  t: { categories?: Record<string, string> }
) {
  const labelKey = CATEGORY_LABEL_KEYS[category];
  return labelKey ? t.categories?.[labelKey] || category : category;
}

export function getTripInitial(name: string) {
  const match = name.trim().match(/[A-Za-zÀ-ÿ0-9]/);
  return (match?.[0] || "T").toUpperCase();
}
