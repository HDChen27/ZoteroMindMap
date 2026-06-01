import { config } from "../../package.json";

const PREFS_PREFIX = config.prefsPrefix;

export const PREFS = {
  mineruAPIKey: `${PREFS_PREFIX}.mineru.apiKey`,
  mineruEnabled: `${PREFS_PREFIX}.mineru.enabled`,
} as const;

export function getMinerUAPIKey(): string {
  return String(Zotero.Prefs.get(PREFS.mineruAPIKey, true) || "");
}

export function isMinerUEnabled(): boolean {
  const value = Zotero.Prefs.get(PREFS.mineruEnabled, true);
  return value === undefined ? true : Boolean(value);
}

export function setMinerUAPIKey(value: string) {
  return Zotero.Prefs.set(PREFS.mineruAPIKey, value, true);
}

export function setMinerUEnabled(value: boolean) {
  return Zotero.Prefs.set(PREFS.mineruEnabled, value, true);
}
