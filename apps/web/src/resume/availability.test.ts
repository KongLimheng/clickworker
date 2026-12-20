import { describe, expect, it } from 'vitest';

import {
  applyAvailabilityPreset,
  AVAILABILITY_PRESETS,
  isAvailabilityPreset,
  normalizeAvailability,
} from './availability';

describe('availability presets', () => {
  it('offers quick presets and applies a preset value trimmed to the contract limit', () => {
    expect(AVAILABILITY_PRESETS.length).toBeGreaterThanOrEqual(4);
    const first = AVAILABILITY_PRESETS[0];
    if (!first) throw new Error('missing first availability preset');
    expect(first).toEqual({ label: 'Immediately', value: 'Available immediately' });
    expect(applyAvailabilityPreset(first)).toBe('Available immediately');
  });

  it('keeps the editable value and matches presets case-insensitively', () => {
    expect(normalizeAvailability('  Open to offers  ')).toBe('Open to offers');
    expect(normalizeAvailability(null)).toBe('');
    expect(normalizeAvailability('x'.repeat(220))).toHaveLength(200);
    const preset = AVAILABILITY_PRESETS.find((item) => item.label === '2 weeks');
    if (!preset) throw new Error('missing 2 weeks preset');
    expect(isAvailabilityPreset('available within 2 WEEKS', preset)).toBe(true);
    expect(isAvailabilityPreset('Remote only', preset)).toBe(false);
  });
});
