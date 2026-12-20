/** Quick availability presets for the editable availability field. */
export interface AvailabilityPreset {
  label: string;
  value: string;
}

export const AVAILABILITY_PRESETS: readonly AvailabilityPreset[] = [
  { label: 'Immediately', value: 'Available immediately' },
  { label: '2 weeks', value: 'Available within 2 weeks' },
  { label: '1 month', value: 'Available within 1 month' },
  { label: 'Open to offers', value: 'Open to offers' },
  { label: 'Freelance / project', value: 'Available for freelance or project work' },
];

const MAX_AVAILABILITY_LENGTH = 200;

/** Trims the free-text availability value to the API contract length. */
export function normalizeAvailability(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .slice(0, MAX_AVAILABILITY_LENGTH);
}

/** Applies a preset value to the availability field. */
export function applyAvailabilityPreset(preset: AvailabilityPreset): string {
  return normalizeAvailability(preset.value);
}

/** Whether the current value matches a preset (for chip active styling). */
export function isAvailabilityPreset(value: string | null | undefined, preset: AvailabilityPreset): boolean {
  return normalizeAvailability(value).toLowerCase() === preset.value.toLowerCase();
}
