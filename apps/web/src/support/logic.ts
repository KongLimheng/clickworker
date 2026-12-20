/** Pure FAQ search, canned help matching, and localStorage read-state helpers. */

export interface SupportTopic {
  id: string;
  category: string;
  question: string;
  answer: string;
  keywords: string[];
}

/** Frontend-only help topics shown in the support widget (no Admin backend). */
export const SUPPORT_TOPICS: readonly SupportTopic[] = [
  {
    id: 'account-login',
    category: 'Account & login',
    question: 'How do I log in or fix a login problem?',
    answer:
      'Use the email address or phone number you registered with and your password under Log In. If you forgot your password, password reset is not available in the app yet — email hr@clickworker.com.kh and our team will help you regain access.',
    keywords: ['login', 'log in', 'sign in', 'password', 'account', 'access', 'locked', 'register'],
  },
  {
    id: 'resume-profile',
    category: 'Resumes & profile',
    question: 'How do I create or publish a resume?',
    answer:
      'Go to My Portal (or Create a Resume on the home page), fill in your skills, experience and availability, then submit the resume for Admin review. Once approved it appears on the Talent Board so employers can find you.',
    keywords: ['resume', 'cv', 'profile', 'publish', 'talent board', 'skills', 'completeness'],
  },
  {
    id: 'apply-job',
    category: 'Jobs & applications',
    question: 'How do I apply for a job?',
    answer:
      'Open any job and click Easy Apply. Log in or create a Job Seeker account, pick one of your resumes, add an optional cover note or expected salary, and submit. You can track every stage from My Portal.',
    keywords: ['apply', 'application', 'easy apply', 'job', 'interview', 'stage', 'status'],
  },
  {
    id: 'post-job',
    category: 'Employers & hiring',
    question: 'How do I post a job or review applicants?',
    answer:
      'Sign in with an Employer HR account, then click Post Vacancy (or Post a Job). Published openings stay live for 30 days. Open your dashboard to review applicants, update stages and manage the hiring pipeline.',
    keywords: ['post job', 'post a job', 'vacancy', 'employer', 'hr', 'hiring', 'candidate', 'pipeline'],
  },
  {
    id: 'unlock-resumes',
    category: 'Unlocking resumes',
    question: 'How do employers unlock candidate contact details?',
    answer:
      'Employers unlock a published resume with a free unlock — every new Employer HR account gets 5 — or by paying with KHQR. Once unlocked, the full profile, contact details and messaging become available.',
    keywords: ['unlock', 'contact', 'phone', 'email', 'khqr', 'free', 'candidate', 'resume access'],
  },
  {
    id: 'rewards-payouts',
    category: 'Rewards & payouts',
    question: 'How do job seekers earn and withdraw rewards?',
    answer:
      'Each resume you create and publish earns $0.10, and you receive 70% of the price whenever an employer unlocks your resume. Add a bank account in My Portal, then request a payout once your balance reaches the $25 minimum.',
    keywords: ['reward', 'payout', 'money', 'earn', 'withdraw', 'bank', 'balance', 'salary'],
  },
  {
    id: 'messaging',
    category: 'Messages',
    question: 'How do I read or send messages?',
    answer:
      'When you are signed in, the Messaging dock appears at the bottom-right. Open the inbox to see conversations, read replies and type a message. Employers start conversations from an unlocked resume on the Talent Board.',
    keywords: ['message', 'messages', 'chat', 'inbox', 'reply', 'dock', 'unread', 'conversation'],
  },
  {
    id: 'legal',
    category: 'Legal & privacy',
    question: 'Where can I read the Privacy Policy or Service Agreement?',
    answer:
      'Open the Legal Center from the footer links: Privacy Policy, Code of Conduct and Service Agreement. Each document has a table of contents and a Download PDF button.',
    keywords: ['legal', 'privacy', 'policy', 'terms', 'service agreement', 'conduct', 'pdf', 'data'],
  },
  {
    id: 'contact-support',
    category: 'Contact support',
    question: 'How do I contact support?',
    answer:
      'Email our team at hr@clickworker.com.kh or call +855 98 671 007 during Phnom Penh office hours. We usually reply within a few hours.',
    keywords: ['contact', 'support', 'help', 'email', 'phone', 'human', 'admin', 'team'],
  },
];

/** Fallback answer when no FAQ keyword matches a question. */
export const SUPPORT_FALLBACK_ANSWER =
  "I couldn't find a matching help topic. Email us at hr@clickworker.com.kh or call +855 98 671 007 and we'll help you out.";

/** Normalizes text into lowercase search tokens. */
function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);
}

/** Returns FAQ topics matching a search query (all topics when empty). */
export function searchSupportTopics(query: string): SupportTopic[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [...SUPPORT_TOPICS];
  const queryTokens = tokens(trimmed);
  return SUPPORT_TOPICS.map((topic) => {
    const haystack = [topic.category, topic.question, topic.answer, ...topic.keywords]
      .join(' ')
      .toLowerCase();
    let score = 0;
    if (haystack.includes(trimmed)) score += 5;
    for (const token of queryTokens) {
      if (topic.keywords.some((keyword) => keyword.toLowerCase().includes(token))) score += 2;
      if (haystack.includes(token)) score += 1;
    }
    return { topic, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.topic);
}

/** Finds the best FAQ answer for a free-text question, or the contact fallback. */
export function supportReply(question: string): { answer: string; topic: SupportTopic | null } {
  const matches = searchSupportTopics(question);
  const best = matches[0] ?? null;
  return { answer: best ? best.answer : SUPPORT_FALLBACK_ANSWER, topic: best };
}

export interface SupportReadState {
  greetDismissed: boolean;
  hasOpened: boolean;
}

export const SUPPORT_STATE_KEY = 'cw_support_help_v1';
export const SUPPORT_GREETING_DELAY_MS = 1800;

/** Parses the persisted support widget read state safely. */
export function parseSupportState(raw: string | null): SupportReadState {
  if (!raw) return { greetDismissed: false, hasOpened: false };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return { greetDismissed: false, hasOpened: false };
    }
    return {
      greetDismissed: 'greetDismissed' in parsed && parsed.greetDismissed === true,
      hasOpened: 'hasOpened' in parsed && parsed.hasOpened === true,
    };
  } catch {
    return { greetDismissed: false, hasOpened: false };
  }
}

/** Serializes support widget read state for localStorage. */
export function serializeSupportState(state: SupportReadState): string {
  return JSON.stringify({
    greetDismissed: state.greetDismissed,
    hasOpened: state.hasOpened,
  });
}
