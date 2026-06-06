import { config } from "../../package.json";

const PREFS_PREFIX = config.prefsPrefix;

export const PREFS = {
  mineruAPIKey: `${PREFS_PREFIX}.mineru.apiKey`,
  mineruEnabled: `${PREFS_PREFIX}.mineru.enabled`,
  mindMapDebugLogging: `${PREFS_PREFIX}.mindmap.debugLogging`,
  summaryAPIKey: `${PREFS_PREFIX}.summary.apiKey`,
  summaryAPIUrl: `${PREFS_PREFIX}.summary.baseUrl`,
  summaryModel: `${PREFS_PREFIX}.summary.model`,
  summaryLanguage: `${PREFS_PREFIX}.summary.language`,
  summaryHybridEnabled: `${PREFS_PREFIX}.summary.hybridEnabled`,
  summaryFallbackToRule: `${PREFS_PREFIX}.summary.fallbackToRule`,
  summaryTemperature: `${PREFS_PREFIX}.summary.temperature`,
  summaryMaxOutputTokens: `${PREFS_PREFIX}.summary.maxOutputTokens`,
  summaryMaxInputChars: `${PREFS_PREFIX}.summary.maxInputChars`,
  summaryMaxPointsPerCategory: `${PREFS_PREFIX}.summary.maxPointsPerCategory`,
  summaryMaxEvidencePerCategory: `${PREFS_PREFIX}.summary.maxEvidencePerCategory`,
} as const;

export type SummaryLanguage = "zh-CN" | "en";

export interface SummaryPrefsState {
  apiKey: string;
  apiUrl: string;
  model: string;
  language: SummaryLanguage;
  hybridEnabled: boolean;
  fallbackToRule: boolean;
  temperature: string;
  maxOutputTokens: string;
  maxInputChars: string;
  maxPointsPerCategory: string;
  maxEvidencePerCategory: string;
}

const SUMMARY_DEFAULTS: SummaryPrefsState = {
  apiKey: "",
  apiUrl: "https://api.deepseek.com",
  model: "",
  language: "zh-CN",
  hybridEnabled: false,
  fallbackToRule: true,
  temperature: "0.7",
  maxOutputTokens: "2048",
  maxInputChars: "12000",
  maxPointsPerCategory: "4",
  maxEvidencePerCategory: "5",
};

export function getMinerUAPIKey(): string {
  return String(Zotero.Prefs.get(PREFS.mineruAPIKey, true) || "");
}

export function isMinerUEnabled(): boolean {
  const value = Zotero.Prefs.get(PREFS.mineruEnabled, true);
  return value === undefined ? true : Boolean(value);
}

export function isMindMapDebugLoggingEnabled(): boolean {
  const value = Zotero.Prefs.get(PREFS.mindMapDebugLogging, true);
  return value === undefined ? true : Boolean(value);
}

export function setMinerUAPIKey(value: string) {
  return Zotero.Prefs.set(PREFS.mineruAPIKey, value, true);
}

export function setMinerUEnabled(value: boolean) {
  return Zotero.Prefs.set(PREFS.mineruEnabled, value, true);
}

export function setMindMapDebugLoggingEnabled(value: boolean) {
  return Zotero.Prefs.set(PREFS.mindMapDebugLogging, value, true);
}

function getStringPref(key: string, fallback: string) {
  return String(Zotero.Prefs.get(key, true) ?? fallback);
}

function getBooleanPref(key: string, fallback: boolean) {
  const value = Zotero.Prefs.get(key, true);
  return value === undefined ? fallback : Boolean(value);
}

export function getSummaryPrefs(): SummaryPrefsState {
  return {
    apiKey: getStringPref(PREFS.summaryAPIKey, SUMMARY_DEFAULTS.apiKey),
    apiUrl: getStringPref(PREFS.summaryAPIUrl, SUMMARY_DEFAULTS.apiUrl),
    model: getStringPref(PREFS.summaryModel, SUMMARY_DEFAULTS.model),
    language: getStringPref(
      PREFS.summaryLanguage,
      SUMMARY_DEFAULTS.language,
    ) as SummaryLanguage,
    hybridEnabled: getBooleanPref(
      PREFS.summaryHybridEnabled,
      SUMMARY_DEFAULTS.hybridEnabled,
    ),
    fallbackToRule: getBooleanPref(
      PREFS.summaryFallbackToRule,
      SUMMARY_DEFAULTS.fallbackToRule,
    ),
    temperature: getStringPref(
      PREFS.summaryTemperature,
      SUMMARY_DEFAULTS.temperature,
    ),
    maxOutputTokens: getStringPref(
      PREFS.summaryMaxOutputTokens,
      SUMMARY_DEFAULTS.maxOutputTokens,
    ),
    maxInputChars: getStringPref(
      PREFS.summaryMaxInputChars,
      SUMMARY_DEFAULTS.maxInputChars,
    ),
    maxPointsPerCategory: getStringPref(
      PREFS.summaryMaxPointsPerCategory,
      SUMMARY_DEFAULTS.maxPointsPerCategory,
    ),
    maxEvidencePerCategory: getStringPref(
      PREFS.summaryMaxEvidencePerCategory,
      SUMMARY_DEFAULTS.maxEvidencePerCategory,
    ),
  };
}

export function setSummaryStringPref(
  key:
    | "summaryAPIKey"
    | "summaryAPIUrl"
    | "summaryModel"
    | "summaryLanguage"
    | "summaryTemperature"
    | "summaryMaxOutputTokens"
    | "summaryMaxInputChars"
    | "summaryMaxPointsPerCategory"
    | "summaryMaxEvidencePerCategory",
  value: string,
) {
  return Zotero.Prefs.set(PREFS[key], value, true);
}

export function setSummaryBooleanPref(
  key: "summaryHybridEnabled" | "summaryFallbackToRule",
  value: boolean,
) {
  return Zotero.Prefs.set(PREFS[key], value, true);
}
