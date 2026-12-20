/** Cambodian provinces for the searchable multi-select chips panel. */
export const CAMBODIAN_PROVINCES = [
  'Banteay Meanchey',
  'Battambang',
  'Kampong Cham',
  'Kampong Chhnang',
  'Kampong Speu',
  'Kampong Thom',
  'Kampot',
  'Kandal',
  'Kep',
  'Koh Kong',
  'Kratie',
  'Mondulkiri',
  'Oddar Meanchey',
  'Pailin',
  'Phnom Penh',
  'Preah Sihanouk',
  'Preah Vihear',
  'Prey Veng',
  'Pursat',
  'Ratanakiri',
  'Siem Reap',
  'Stung Treng',
  'Svay Rieng',
  'Takeo',
  'Tboung Khmum',
] as const;

export type CambodianProvince = (typeof CAMBODIAN_PROVINCES)[number];

/** Maximum number of provinces accepted by the API contract. */
export const MAX_PROVINCES = 25;

const MAX_PROVINCE_LENGTH = 80;

/** Trims, de-duplicates and caps selected provinces in selection order. */
export function normalizeProvinces(values: readonly string[] | null | undefined): string[] {
  const result: string[] = [];
  for (const raw of values ?? []) {
    const name = String(raw ?? '')
      .trim()
      .slice(0, MAX_PROVINCE_LENGTH);
    if (!name || result.includes(name)) continue;
    result.push(name);
    if (result.length >= MAX_PROVINCES) break;
  }
  return result;
}

/** Returns provinces matching the search text, keeping selected ones easy to spot. */
export function filterProvinces(query: string, selected: readonly string[] = []): string[] {
  const needle = query.trim().toLowerCase();
  const chosen = new Set(normalizeProvinces(selected));
  return CAMBODIAN_PROVINCES.filter((province) => {
    if (needle && !province.toLowerCase().includes(needle)) return false;
    return true;
  }).sort((a, b) => Number(chosen.has(b)) - Number(chosen.has(a)) || a.localeCompare(b));
}

/** Adds or removes one province without exceeding the contract limit. */
export function toggleProvince(selected: readonly string[], province: string): string[] {
  const current = normalizeProvinces(selected);
  const name = String(province ?? '')
    .trim()
    .slice(0, MAX_PROVINCE_LENGTH);
  if (!name) return current;
  if (current.includes(name)) return current.filter((item) => item !== name);
  if (current.length >= MAX_PROVINCES) return current;
  return [...current, name];
}

/** Default clearing helper for the "Clear all" button. */
export function clearProvinces(): string[] {
  return [];
}

/** Human count label shown in the provinces header. */
export function provinceCountLabel(count: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  return `${safe} selected`;
}

/** Checks whether a province name is in the official list (case-insensitive). */
export function isKnownProvince(value: string): boolean {
  const needle = value.trim().toLowerCase();
  return CAMBODIAN_PROVINCES.some((province) => province.toLowerCase() === needle);
}
