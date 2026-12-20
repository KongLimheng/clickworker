import { describe, expect, it } from 'vitest';

import { buildApplyPayload, formatSkills, parseSkillsInput, quickProfileFromUser } from './applyForm';

describe('Easy Apply form helpers', () => {
  it('formats and parses deduplicated skills', () => {
    expect(formatSkills(['AutoCAD', ' Civil 3D ', ''])).toBe('AutoCAD, Civil 3D');
    expect(formatSkills(null)).toBe('');
    expect(parseSkillsInput('AutoCAD, Civil 3D; autocad\nExcel')).toEqual({
      skills: ['AutoCAD', 'Civil 3D', 'Excel'],
      error: null,
    });
    expect(parseSkillsInput('')).toEqual({ skills: [], error: null });
  });

  it('reports skills that exceed contract limits', () => {
    expect(parseSkillsInput('x'.repeat(81)).error).toContain('80 characters');
    const tooMany = Array.from({ length: 61 }, (_, index) => `Skill ${index}`).join(',');
    expect(parseSkillsInput(tooMany).error).toContain('at most 60');
  });

  it('builds the apply payload with resume, CV, skills and salary', () => {
    const built = buildApplyPayload({
      resumeId: 'resume-1',
      cvFileId: 'file-1',
      skillsInput: 'AutoCAD, Excel',
      coverLetter: '  I would love to help.  ',
      expectedSalary: '800',
    });
    expect(built.error).toBeNull();
    expect(built.payload).toEqual({
      resumeId: 'resume-1',
      cvFileId: 'file-1',
      skills: ['AutoCAD', 'Excel'],
      coverLetter: 'I would love to help.',
      expectedSalary: 800,
    });
  });

  it('keeps optional fields empty and validates required fields', () => {
    const optional = buildApplyPayload({
      resumeId: 'resume-1',
      cvFileId: null,
      skillsInput: '',
      coverLetter: '',
      expectedSalary: '',
    });
    expect(optional.payload).toEqual({
      resumeId: 'resume-1',
      cvFileId: null,
      skills: [],
      coverLetter: null,
      expectedSalary: null,
    });
    expect(
      buildApplyPayload({
        resumeId: '',
        cvFileId: null,
        skillsInput: '',
        coverLetter: '',
        expectedSalary: '',
      }).error,
    ).toBe('Select a resume to apply with.');
    expect(
      buildApplyPayload({
        resumeId: 'resume-1',
        cvFileId: null,
        skillsInput: 'x'.repeat(81),
        coverLetter: '',
        expectedSalary: '',
      }).error,
    ).toContain('80 characters');
    expect(
      buildApplyPayload({
        resumeId: 'resume-1',
        cvFileId: null,
        skillsInput: '',
        coverLetter: '',
        expectedSalary: '1.5',
      }).error,
    ).toContain('whole number');
    expect(
      buildApplyPayload({
        resumeId: 'resume-1',
        cvFileId: null,
        skillsInput: '',
        coverLetter: '',
        expectedSalary: '9999999',
      }).error,
    ).toContain('1,000,000');
  });

  it('prefills Quick Profile fields from the signed-in seeker', () => {
    expect(
      quickProfileFromUser({
        name: ' Sokha Chan ',
        email: 'sokha@example.com',
        phone: '+855 12 345 678',
      }),
    ).toEqual({ name: 'Sokha Chan', email: 'sokha@example.com', phone: '+855 12 345 678' });
    expect(quickProfileFromUser(null)).toEqual({ name: '', email: '', phone: '' });
  });
});
