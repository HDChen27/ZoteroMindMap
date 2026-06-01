import type { SectionType } from "./types";

export function normalizeSectionType(title: string): SectionType {
  const value = title.trim().toLowerCase();

  if (value === "abstract" || value === "summary") return "abstract";
  if (value === "introduction" || value === "background") {
    return "introduction";
  }
  if (
    value === "methods" ||
    value === "methodology" ||
    value === "experimental"
  ) {
    return "method";
  }
  if (value === "results" || value === "findings") return "results";
  if (value === "discussion") return "discussion";
  if (value === "conclusion" || value === "conclusions") {
    return "conclusion";
  }

  return "other";
}
