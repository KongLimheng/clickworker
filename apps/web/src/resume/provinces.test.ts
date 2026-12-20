import { describe, expect, it } from 'vitest';

import {
  CAMBODIAN_PROVINCES,
  clearProvinces,
  filterProvinces,
  isKnownProvince,
  normalizeProvinces,
  provinceCountLabel,
  toggleProvince,
} from './provinces';

describe('Cambodian provinces helpers', () => {
  it('lists the 25 Cambodian provinces including Phnom Penh and Siem Reap', () => {
    expect(CAMBODIAN_PROVINCES).toHaveLength(25);
    expect(CAMBODIAN_PROVINCES).toContain('Phnom Penh');
    expect(CAMBODIAN_PROVINCES).toContain('Siem Reap');
    expect(new Set(CAMBODIAN_PROVINCES).size).toBe(25);
    expect(isKnownProvince('phnom penh')).toBe(true);
    expect(isKnownProvince('Atlantis')).toBe(false);
  });

  it('filters provinces case-insensitively and keeps selected ones at the top', () => {
    expect(filterProvinces('siem')).toEqual(['Siem Reap']);
    expect(filterProvinces('PHNOM')).toEqual(['Phnom Penh']);
    expect(filterProvinces('zzz')).toEqual([]);
    const filtered = filterProvinces('', ['Takeo']);
    expect(filtered[0]).toBe('Takeo');
    expect(filtered).toHaveLength(25);
  });

  it('toggles provinces without duplicates and normalizes selected values', () => {
    expect(toggleProvince([], 'Phnom Penh')).toEqual(['Phnom Penh']);
    expect(toggleProvince(['Phnom Penh'], 'Phnom Penh')).toEqual([]);
    expect(normalizeProvinces([' Kandal ', 'Kandal', '', 'Takeo'])).toEqual(['Kandal', 'Takeo']);
    expect(clearProvinces()).toEqual([]);
    expect(provinceCountLabel(3)).toBe('3 selected');
  });

  it('caps selections at the 25-province contract limit', () => {
    const selected = CAMBODIAN_PROVINCES.slice(0, 25);
    expect(toggleProvince(selected, 'Another Province')).toHaveLength(25);
    expect(normalizeProvinces([...selected, ...selected, 'Extra'])).toHaveLength(25);
  });
});
