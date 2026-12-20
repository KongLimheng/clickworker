import { describe, expect, it } from 'vitest';

import {
  CV_TEMPLATE_IDS,
  CV_TEMPLATES,
  cvFileName,
  cvFileStem,
  getCvTemplate,
  normalizeCvTemplate,
} from './cvTemplates';

describe('CV Studio templates', () => {
  it('offers the slate, navy and banner templates', () => {
    expect(CV_TEMPLATE_IDS).toEqual(['slate', 'navy', 'banner']);
    expect(CV_TEMPLATES.map((template) => template.name)).toEqual(['Slate', 'Navy', 'Banner']);
    for (const template of CV_TEMPLATES) {
      expect(template.description.length).toBeGreaterThan(10);
      expect(template.headerClass.length).toBeGreaterThan(10);
    }
  });

  it('normalizes unknown template ids to slate', () => {
    expect(normalizeCvTemplate('navy')).toBe('navy');
    expect(normalizeCvTemplate('banner')).toBe('banner');
    expect(normalizeCvTemplate('unknown')).toBe('slate');
    expect(normalizeCvTemplate(undefined)).toBe('slate');
    expect(getCvTemplate('banner').name).toBe('Banner');
  });

  it('builds a safe CV file name from the applicant name', () => {
    expect(cvFileStem({ applicantName: 'Sokha Chan', headline: 'Engineer' })).toBe('Sokha_Chan');
    expect(cvFileName({ applicantName: 'Sokha Chan', headline: 'Engineer' })).toBe('Sokha_Chan_CV.pdf');
    expect(cvFileName({ applicantName: '  ', headline: '' })).toBe('Applicant_CV.pdf');
  });
});
