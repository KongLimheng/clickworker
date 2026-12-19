import { describe, expect, it } from 'vitest';

import { LEGAL_META_ROWS, getLegalDocument, legalKeyFromHash, plainLegalText } from './legalContent';
import { LEGAL_DOCUMENTS } from './legalData';

describe('legal center content', () => {
  it('exposes the three legal documents with structured sections, tables and signatures', () => {
    expect(LEGAL_DOCUMENTS.map((doc) => doc.key)).toEqual(['privacy', 'conduct', 'service']);
    expect(LEGAL_DOCUMENTS.map((doc) => doc.title)).toEqual([
      'Privacy Policy',
      'Code of Conduct',
      'Service Agreement',
    ]);
    for (const doc of LEGAL_DOCUMENTS) {
      expect(doc.sections.length).toBeGreaterThan(5);
      expect(doc.subtitle.length).toBeGreaterThan(10);
      for (const section of doc.sections) {
        expect(section.h.length).toBeGreaterThan(2);
        expect(section.items.length).toBeGreaterThan(0);
      }
    }
    const tableDoc = getLegalDocument('privacy');
    const tableBlock = tableDoc.sections
      .flatMap((section) => section.items)
      .find((item) => typeof item !== 'string' && 't' in item);
    expect(tableBlock).toBeTruthy();
    if (tableBlock && typeof tableBlock !== 'string' && 't' in tableBlock) {
      expect(tableBlock.t.cols.length).toBeGreaterThan(1);
      expect(tableBlock.t.rows.length).toBeGreaterThan(0);
    }
    expect(getLegalDocument('conduct').signature?.h).toBe('Acknowledgment');
    expect(getLegalDocument('service').signature?.h).toBe('Acceptance');
  });

  it('parses legal URL hashes and strips bold markers', () => {
    expect(legalKeyFromHash('#legal-privacy')).toBe('privacy');
    expect(legalKeyFromHash('#legal-conduct')).toBe('conduct');
    expect(legalKeyFromHash('#legal-service')).toBe('service');
    expect(legalKeyFromHash('#job-123')).toBeNull();
    expect(legalKeyFromHash('#legal-unknown')).toBeNull();
    expect(plainLegalText('**Clickworker** means us')).toBe('Clickworker means us');
    expect(LEGAL_META_ROWS).toHaveLength(4);
  });
});
