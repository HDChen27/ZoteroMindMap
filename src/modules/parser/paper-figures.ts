import type { PaperIR } from "../domain/types";

export interface PaperFigureRecord {
  figureId: string;
  caption: string;
  assetPath?: string;
  sectionId: string;
  sectionTitle?: string;
  page?: number;
  bbox?: [number, number, number, number];
}

const FIGURE_ID_PATTERN = /\b(?:Figure|Fig\.?)\s*(\d+[A-Za-z]?)\b/iu;

export function normalizeFigureId(value: string) {
  const trimmed = value.replace(/\s+/g, " ").trim();
  const match = trimmed.match(FIGURE_ID_PATTERN);
  if (match) {
    return `Figure ${match[1]}`;
  }
  return trimmed;
}

export function extractFigureId(text: string) {
  const normalized = normalizeFigureId(text);
  return /^Figure\s+\d+[A-Za-z]?$/u.test(normalized) ? normalized : "";
}

export function collectPaperFigures(ir: PaperIR): PaperFigureRecord[] {
  const sectionTitleById = new Map(
    ir.sections.map((section) => [section.id, section.title]),
  );

  return ir.blocks
    .filter((block) => block.type === "figure")
    .map((block) => ({
      figureId: extractFigureId(block.text || ""),
      caption: (block.text || "").trim(),
      assetPath: block.assetPath,
      sectionId: block.sectionId,
      sectionTitle: sectionTitleById.get(block.sectionId),
      page: block.page,
      bbox: block.bbox,
    }))
    .filter((figure) => figure.figureId);
}
