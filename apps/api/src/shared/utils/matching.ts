const STOP_WORDS = new Set([
  'and',
  'the',
  'with',
  'for',
  'from',
  'that',
  'this',
  'have',
  'has',
  'are',
  'was',
  'will',
  'your',
  'you',
  'our',
  'their',
  'they',
  'job',
  'work',
  'team',
  'able',
  'role',
  'years',
  'year',
  'experience',
]);

export interface MatchResume {
  category: string;
  location: string;
  yearsExperience: number;
  skills: string[];
  headline: string;
}

export interface MatchJob {
  category: string;
  location: string;
  description: string;
  requirements: string[];
  title: string;
}

function tokens(value: string | null | undefined): string[] {
  return String(value ?? '')
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((word) => word.trim())
    .filter((word) => word.length >= 2 && !STOP_WORDS.has(word));
}

/**
 * Deterministic skill-match score (0–100) based on the data the frontend already
 * collects: sector, location, experience and the overlap between resume skills and
 * the job description/requirements.
 */
export function matchScore(resume: MatchResume, job: MatchJob): number {
  let score = 45;
  if (resume.category === job.category) score += 18;

  const resumeLocation = String(resume.location).toLowerCase();
  const jobLocation = String(job.location).toLowerCase();
  if (jobLocation.includes('remote') || resumeLocation === jobLocation) score += 10;
  else if (jobLocation.includes(resumeLocation) || resumeLocation.includes(jobLocation)) score += 6;

  const jobText = new Set(tokens([job.title, job.description, ...job.requirements].join(' ')));
  const skills = resume.skills.map((skill) => skill.toLowerCase()).filter(Boolean);
  const matched = skills.filter((skill) => {
    if (jobText.has(skill)) return true;
    const words = tokens(skill);
    return words.length > 0 && words.every((word) => jobText.has(word));
  });
  if (skills.length > 0) {
    score += Math.round((matched.length / skills.length) * 22);
  }

  score += Math.min(5, Math.floor(resume.yearsExperience / 2));
  return Math.max(35, Math.min(99, score));
}
