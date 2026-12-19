/**
 * Static legal documents for the Legal Center overlay. Content mirrors the
 * approved uploaded snapshot (Privacy Policy, Code of Conduct, Service
 * Agreement). Kept as typed data so tabs, table of contents and PDF export
 * share one source.
 */
export type LegalDocumentKey = 'privacy' | 'conduct' | 'service';

export interface LegalTableColumn {
  h: string;
  w?: number;
}

export interface LegalTableBlock {
  t: {
    cols: LegalTableColumn[];
    rows: string[][];
  };
}

export interface LegalListBlock {
  b: string[];
}

export type LegalItem = string | LegalTableBlock | LegalListBlock;

export interface LegalSection {
  h: string;
  items: LegalItem[];
}

export interface LegalSignature {
  h: string;
  text: string;
  left: string;
  right: string;
}

export interface LegalDocument {
  key: LegalDocumentKey;
  title: string;
  icon: string;
  sub: string;
  subtitle: string;
  sections: LegalSection[];
  signature?: LegalSignature;
}

export const LEGAL_DOCUMENTS: LegalDocument[] = [
  {
    key: 'privacy',
    title: 'Privacy Policy',
    icon: 'fa-user-shield',
    sub: 'Job Seekers & Employers',
    subtitle: 'How Clickworker collects, uses, shares and protects personal data',
    sections: [
      {
        h: 'Introduction and Scope',
        items: [
          'Clickworker Co., Ltd. (**“Clickworker”, “we”, “us”**) operates the ClickWorker Smart Recruitment & Cloud ATS, including the Talent Board, resume builder, job board, applicant tracking pipeline, messaging and dashboard features, at www.clickworker.com.kh (the **“Platform”**).',
          'This Privacy Policy explains how we handle personal data of two groups of users: **Job Seekers** (including freelancers who create a resume) and **Employers / HR users** (companies and HR professionals who post jobs, unlock resumes and manage candidates).',
          'By creating an account or using the Platform you confirm that you have read this Policy. If you do not agree, please do not use the Platform.',
          'We handle personal data in line with the laws of the Kingdom of Cambodia that apply to us, including the Law on Electronic Commerce, the Law on Consumer Protection and the Labor Law, and with good international practice.',
        ],
      },
      {
        h: 'Personal Data We Collect',
        items: [
          'The table below shows what we collect from each user type.',
          {
            t: {
              cols: [
                {
                  h: 'Category',
                  w: 1900,
                },
                {
                  h: 'Job Seekers',
                  w: 3800,
                },
                {
                  h: 'Employers / HR',
                  w: 3800,
                },
              ],
              rows: [
                [
                  'Account data',
                  'Full name, email address, phone number, password (stored in protected form), preferred language',
                  'Company name, contact person name and job title, work email, phone number, password (stored in protected form)',
                ],
                [
                  'Profile content',
                  'Resume details: photo, education, work experience, skills, tools, certificates, languages, location, availability, expected pay, attached CV files (PDF, DOCX, TXT)',
                  'Company profile, industry, location, job postings, job requirements and benefits',
                ],
                [
                  'Hiring activity',
                  'Jobs applied to, application status, messages with employers, saved or bookmarked jobs',
                  'Candidates viewed, unlocked, shortlisted or selected; pipeline stages and notes; messages with candidates',
                ],
                [
                  'Payment data',
                  'Bank account details you supply to receive rewards; reward balance and payout history',
                  'KHQR payment transaction IDs, amounts, unlock history and free-unlock balance. We do not collect your bank login or card PIN',
                ],
                [
                  'Technical data',
                  'Device and browser type, IP address, login times, language and display settings, QR-login session tokens',
                  'Device and browser type, IP address, login times, language and display settings, QR-login session tokens',
                ],
                [
                  'Communications',
                  'Support requests, reports and feedback you send us',
                  'Support requests, reports and feedback you send us',
                ],
              ],
            },
          },
          'You choose what to put in your resume or company profile. Please do not upload sensitive information that is not needed for hiring, such as national ID numbers, religion, political views or health records.',
        ],
      },
      {
        h: 'How We Use Personal Data',
        items: [
          'We use personal data only for the purposes below, and only where we have a lawful reason to do so (your agreement, performing our agreement with you, our legitimate interests, or a legal duty).',
          {
            b: [
              '**Provide the Platform:** create and secure accounts, host resumes and job posts, run the Talent Board and applicant pipeline, and enable messaging between users.',
              '**Review and approve content:** our Admin team reviews each resume before it is published, to keep the Talent Board accurate and safe.',
              '**Process payments and rewards:** confirm KHQR unlock payments, calculate Job Seeker rewards and release monthly payouts.',
              '**Match and recommend:** suggest relevant jobs to Job Seekers and relevant candidates to Employers.',
              '**Protect the Platform:** detect fraud, fake resumes, fake jobs, spam, abuse and unauthorized access, and enforce our Code of Conduct and Service Agreement.',
              '**Communicate:** send service notices, security alerts, status updates and, where permitted, product news you can opt out of.',
              '**Improve the service:** analyze usage in aggregate or de-identified form to fix problems and improve features.',
              '**Comply with law:** meet legal, tax, accounting and regulatory duties and respond to lawful requests from authorities.',
            ],
          },
          'We do not sell personal data. We do not use resumes or messages to make decisions about you that are solely automated and that have legal effect on you.',
        ],
      },
      {
        h: 'Resume Visibility, Talent Board and Unlocking',
        items: [
          'Job Seekers control whether a resume is published. A resume appears on the Talent Board only after you request publishing **and** our Admin team approves it.',
          'Before an Employer unlocks a resume, the public preview is limited. Your full name and sharp photo are visible only to you, to Admin, and to an Employer who has unlocked that resume. Skills, experience summary and availability may be visible so that Employers can judge fit.',
          'When an Employer unlocks a resume (using a free unlock or a KHQR payment), that Employer’s account can see your full resume, phone number, email and other contact details, download your attached CV files, message you and select you for hiring.',
          'You can unpublish or delete a resume at any time from your dashboard. Unpublishing stops new Employers from seeing it. It does not remove copies that an Employer already unlocked and saved under its own responsibility (see Section 11).',
        ],
      },
      {
        h: 'Who We Share Personal Data With',
        items: [
          'We share personal data only as described here:',
          {
            b: [
              '**Employers / HR users:** the resume content you choose to publish and, after unlock, your contact details; and, when you apply to a job, your application and resume.',
              '**Job Seekers:** an Employer’s company name, contact person, job posts and messages sent to you.',
              '**Service providers:** hosting, storage, email or SMS delivery, analytics and payment-verification providers who process data for us under written confidentiality and security terms.',
              '**Banks and payment networks:** limited information needed to confirm KHQR payments and to pay rewards to your bank account.',
              '**Authorities and advisers:** where required by law, court order or a valid request from a competent authority, or to protect rights, safety and property; and to our lawyers, auditors and insurers.',
              '**Business transfer:** if Clickworker merges, is acquired or sells assets, data may transfer to the successor, which must honor this Policy.',
            ],
          },
        ],
      },
      {
        h: 'Payments and Financial Data',
        items: [
          'Employers pay for resume unlocks by scanning the Clickworker KHQR code with a KHQR-supported banking app and entering the transaction ID. We keep the transaction ID, amount, date and the resume unlocked. We never receive your banking password or PIN.',
          'Job Seekers who want to receive rewards must add a bank account. We use it only to pay rewards, prevent fraud and meet tax and accounting duties, and we restrict who on our team can see it.',
        ],
      },
      {
        h: 'Cookies, Local Storage and Similar Tools',
        items: [
          'The Platform uses cookies, browser local storage and similar technologies to keep you signed in, remember your language, display preferences and resume template, run QR-code login, and keep the Platform secure.',
          'You can clear or block these in your browser settings, but some features, such as staying signed in, may stop working.',
        ],
      },
      {
        h: 'How Long We Keep Personal Data',
        items: [
          {
            t: {
              cols: [
                {
                  h: 'Data',
                  w: 3200,
                },
                {
                  h: 'Retention',
                  w: 6300,
                },
              ],
              rows: [
                ['Active account and resume', 'While your account is open'],
                [
                  'Closed account',
                  'Deleted or anonymized within 90 days of closure, except data we must keep below',
                ],
                [
                  'Payment, payout and unlock records',
                  'Up to 7 years, for accounting, tax and dispute purposes',
                ],
                ['Security and access logs', 'Up to 12 months, longer if needed to investigate an incident'],
                ['Support and report records', 'Up to 3 years after the matter is closed'],
              ],
            },
          },
          'When data is no longer needed we delete it or irreversibly anonymize it.',
        ],
      },
      {
        h: 'Security',
        items: [
          'We use reasonable technical and organizational measures to protect personal data, including access controls, encrypted connections, password protection, role-based access for our staff, and monitoring for misuse.',
          'No online service is completely secure. Please use a strong, unique password, never share your login or QR-login approval, and sign out on shared devices. Tell us immediately at hr@clickworker.com.kh if you suspect unauthorized access.',
          'If a breach is likely to harm you, we will notify affected users and, where required, the relevant authority without undue delay.',
        ],
      },
      {
        h: 'Your Rights and Choices',
        items: [
          'Subject to applicable law, you may ask us to do the following. We will reply within 30 days and may need to verify your identity first.',
          {
            t: {
              cols: [
                {
                  h: 'Right',
                  w: 2300,
                },
                {
                  h: 'What it means',
                  w: 7200,
                },
              ],
              rows: [
                ['Access', 'Get a copy of the personal data we hold about you'],
                [
                  'Correction',
                  'Fix data that is wrong or incomplete (most of it you can edit yourself in your dashboard)',
                ],
                ['Deletion', 'Ask us to delete your account and data, unless we must keep it by law'],
                ['Restriction / objection', 'Ask us to limit or stop certain uses, such as marketing'],
                [
                  'Withdraw consent',
                  'Withdraw consent at any time, e.g. unpublish your resume; this does not affect past lawful use',
                ],
                ['Complaint', 'Raise a concern with us, or with a competent authority in Cambodia'],
              ],
            },
          },
          'To use these rights, email hr@clickworker.com.kh with the subject “Privacy Request”.',
        ],
      },
      {
        h: 'Employer and HR Responsibilities for Candidate Data',
        items: [
          'After an Employer unlocks a resume, that Employer decides how it uses the candidate’s data for its own hiring and is responsible for that use. Employers must:',
          {
            b: [
              'use candidate data only for recruitment and employment decisions about that candidate;',
              'keep it confidential and secure, and limit access to staff who need it;',
              'not sell, publish, scrape, bulk-export or share it with third parties, recruiters or data brokers;',
              'not contact candidates for unrelated marketing or ask them for payment;',
              'delete candidate data when it is no longer needed for recruitment, or when the candidate asks and the law allows; and',
              'follow the Cambodian Labor Law and respect equal treatment in hiring.',
            ],
          },
          'Misuse of candidate data is a serious breach of our Code of Conduct and Service Agreement and may lead to account termination and legal action.',
        ],
      },
      {
        h: 'International Transfers',
        items: [
          'Our service providers may store or process data outside Cambodia. Where this happens we take steps so that your data is protected to a level consistent with this Policy.',
        ],
      },
      {
        h: 'Children',
        items: [
          'The Platform is for people aged 18 and over. We do not knowingly collect data from anyone under 18. If you believe a minor has registered, contact us and we will delete the account.',
        ],
      },
      {
        h: 'Changes to This Policy',
        items: [
          'We may update this Policy from time to time. We will post the new version with a new effective date and, for material changes, notify you by email or in the Platform. Continued use after the effective date means you accept the update.',
        ],
      },
      {
        h: 'Contact Us',
        items: [
          'Clickworker Co., Ltd., Phnom Penh, Kingdom of Cambodia.  Email: hr@clickworker.com.kh.  Website: www.clickworker.com.kh.',
        ],
      },
    ],
  },
  {
    key: 'conduct',
    title: 'Code of Conduct',
    icon: 'fa-handshake',
    sub: 'Standards of behavior',
    subtitle: 'Standards of behavior for Job Seekers and Employer / HR users',
    sections: [
      {
        h: 'Purpose and Scope',
        items: [
          'Clickworker Co., Ltd. (**“Clickworker”**) built the ClickWorker Smart Recruitment & Cloud ATS (the **“Platform”**) so that people in Cambodia can find work and employers can hire with confidence. This Code of Conduct sets out how every user is expected to behave to keep the Platform fair, safe and trustworthy.',
          'It applies to all **Job Seekers** (including freelancers), all **Employer / HR users** and their staff, in every part of the Platform: resumes, the Talent Board, job posts, applications, the hiring pipeline, messaging, payments and support.',
          'This Code forms part of the Service Agreement. Breaking it can lead to the actions in Section 8.',
        ],
      },
      {
        h: 'Our Core Principles',
        items: [
          {
            b: [
              '**Honesty:** share information that is true, current and complete enough not to mislead.',
              '**Respect:** treat every person with courtesy and dignity, online and offline.',
              '**Fairness:** hire and apply on merit, with equal opportunity.',
              '**Confidentiality:** protect personal and business information you see on the Platform.',
              '**Legality:** follow the laws of the Kingdom of Cambodia, including the Labor Law.',
              '**Free access to work:** no one should ever pay to be considered for a job.',
            ],
          },
        ],
      },
      {
        h: 'Conduct Expected of Job Seekers',
        items: [
          'As a Job Seeker you agree to:',
          {
            b: [
              'give accurate information about your identity, education, experience, skills, certificates and availability, and keep it up to date;',
              'create only **one** account and only resumes about yourself, using your own photo and contact details;',
              'not copy another person’s resume, credentials or documents, or submit forged or altered certificates;',
              'respond to employers politely and promptly, and tell them if you are no longer available or have accepted another job;',
              'attend interviews you have agreed to, or give reasonable notice if you cannot;',
              'not use the Platform to collect employers’ details for spam, resale or unrelated promotion;',
              'not create resumes in bulk, or publish fake resumes, merely to earn rewards; and',
              'give correct bank details and use only your own bank account for rewards.',
            ],
          },
        ],
      },
      {
        h: 'Conduct Expected of Employers and HR Users',
        items: [
          'As an Employer or HR user you agree to:',
          {
            b: [
              '**Post genuine jobs only.** Each post must describe a real vacancy at your organization (or a client you are authorized to hire for), with an accurate title, duties, location, pay range or basis, and requirements. No “ghost”, test or talent-pooling posts presented as live vacancies.',
              '**Never charge candidates.** Do not ask for any fee, deposit, training charge, uniform fee, document fee, or purchase from a candidate at any stage of hiring.',
              '**Hire fairly.** Do not discriminate or screen out candidates because of sex, gender, age, race, nationality, religion, political opinion, disability, marital or family status, or any other unlawful ground, and do not post discriminatory job ads.',
              '**Respect lawful hiring.** Do not hire or recruit through forced labor, debt bondage, human trafficking, child labor or deceptive overseas-work schemes. Offer contracts and conditions that comply with the Cambodian Labor Law.',
              '**Protect candidate data.** Use unlocked resumes and contact details only to assess and hire that candidate. Do not share, resell, scrape, bulk-download or use them for marketing, and do not forward them to third parties without the candidate’s clear consent.',
              '**Do not share your account.** Staff must use their own authorized access. You are responsible for what is done under your account.',
              '**Communicate professionally.** Update application statuses in reasonable time, and tell candidates when a role is filled or closed.',
              '**Keep payments honest.** Pay for unlocks only through the official Clickworker KHQR and enter true transaction IDs. Do not try to get around unlock payments.',
            ],
          },
        ],
      },
      {
        h: 'Behavior Expected From Everyone',
        items: [
          'All users must not:',
          {
            b: [
              'harass, bully, threaten, stalk, insult or demean anyone, or send unwanted sexual, romantic or inappropriate messages;',
              'post or send hateful, violent, sexually explicit, defamatory or illegal content;',
              'impersonate another person, company or Clickworker staff, or falsely claim a relationship with an organization;',
              'use the Platform for fraud, scams, pyramid or multi-level schemes, gambling, loans, or any activity that is illegal;',
              'upload viruses, scrape the Platform with bots, probe for weaknesses, or overload or interfere with it;',
              'try to access accounts, resumes, messages or data you are not entitled to see, or use another person’s QR-login or password;',
              'move conversations off the Platform in order to avoid fees, rewards or safeguards in a way that harms others; or',
              'encourage or help anyone else to break this Code.',
            ],
          },
        ],
      },
      {
        h: 'Messaging and Meeting Etiquette',
        items: [
          'Keep messages professional, relevant to a job and free of pressure. Do not send repeated unsolicited messages, chain messages or advertisements.',
          'Take care when meeting in person. Meet at a business address or a public place, tell someone where you are going, and never send money, pay a fee or hand over original ID documents to anyone you meet through the Platform. Report anyone who asks you to.',
        ],
      },
      {
        h: 'Reporting a Concern',
        items: [
          'If you see behavior that breaks this Code, a suspicious job, a fake resume, a request for money, or a data misuse, please report it at once to **hr@clickworker.com.kh**. Include names, screenshots, the job or resume involved, and dates if you can.',
          'We treat reports confidentially, do not tolerate retaliation against anyone who reports in good faith, and will review each report fairly. In urgent cases involving danger or a crime, contact the police first.',
          'False reports made in bad faith are themselves a breach of this Code.',
        ],
      },
      {
        h: 'Review and Enforcement',
        items: [
          'We review reports and may investigate using Platform records. We act in proportion to the seriousness of the breach, the harm caused and whether it is repeated. Actions may include:',
          {
            t: {
              cols: [
                {
                  h: 'Level',
                  w: 1500,
                },
                {
                  h: 'Typical examples',
                  w: 4300,
                },
                {
                  h: 'Possible action',
                  w: 3700,
                },
              ],
              rows: [
                [
                  'Minor',
                  'Rude message, incomplete or out-of-date profile, one-off off-topic post',
                  'Reminder or warning; request to correct content',
                ],
                [
                  'Serious',
                  'Misleading resume or job post, repeated harassment, sharing unlocked candidate data, discriminatory job ad',
                  'Removal of content; unpublishing of resume or job; temporary suspension; reward or unlock adjustment',
                ],
                [
                  'Severe',
                  'Fraud, fee-charging to candidates, fake identity, trafficking or forced labor, threats, data theft, repeat offenses',
                  'Permanent account termination; forfeiture of unpaid rewards obtained dishonestly; no refund of unused paid unlocks; reporting to authorities; legal action',
                ],
              ],
            },
          },
          'We will usually tell you what rule was broken and give you a chance to respond, except where urgent action is needed to protect people or the Platform, or where the law prevents us.',
        ],
      },
      {
        h: 'Appeals',
        items: [
          'If you believe an action was taken by mistake, email hr@clickworker.com.kh within 14 days with the subject “Appeal” and your explanation. A different member of our team will review it and reply with a final decision.',
        ],
      },
      {
        h: 'Changes to This Code',
        items: [
          'We may update this Code to reflect new risks, laws or features. The latest version is always published on the Platform with its effective date. Continued use means you accept the updated Code.',
        ],
      },
    ],
    signature: {
      h: 'Acknowledgment',
      text: 'By signing below, or by ticking the acceptance box when registering on the Platform, I confirm that I have read, understood and agree to follow this Code of Conduct.',
      left: 'Job Seeker',
      right: 'Employer / HR (authorized representative)',
    },
  },
  {
    key: 'service',
    title: 'Service Agreement',
    icon: 'fa-file-signature',
    sub: 'Terms of Service',
    subtitle: 'Terms of Service between Clickworker and Job Seekers / Employer & HR users',
    sections: [
      {
        h: 'Parties and Acceptance',
        items: [
          'This Service Agreement (the **“Agreement”**) is between **Clickworker Co., Ltd.**, a company in Phnom Penh, Kingdom of Cambodia (**“Clickworker”**), and the person or organization that registers an account on the ClickWorker Smart Recruitment & Cloud ATS at www.clickworker.com.kh (the **“Platform”**) as either a **“Job Seeker”** or an **“Employer”** (also called an Employer / HR user).',
          'You accept this Agreement by ticking the acceptance box, signing it, creating an account or using the Platform. If you accept for a company, you confirm that you have authority to bind it, and “you” means that company.',
          'This Agreement includes our **Privacy Policy** and **Code of Conduct**, which are part of it. If they conflict, this Agreement prevails on commercial terms, and the Code prevails on conduct.',
          'You must be 18 or older, able to enter a binding contract, and legally able to use the Platform in Cambodia.',
        ],
      },
      {
        h: 'Definitions',
        items: [
          {
            t: {
              cols: [
                {
                  h: 'Term',
                  w: 2200,
                },
                {
                  h: 'Meaning',
                  w: 7300,
                },
              ],
              rows: [
                [
                  'Talent Board',
                  'The area of the Platform where approved, published resumes are shown to Employers',
                ],
                [
                  'Resume',
                  'A Job Seeker’s profile and attached documents created or imported on the Platform',
                ],
                [
                  'Unlock',
                  'Gaining access to a Resume’s full details, contact information, CV downloads and messaging, by using a free unlock or by paying the displayed price through KHQR',
                ],
                [
                  'Resume Price',
                  'The price shown on the Platform when an Employer presses “Unlock full resume”',
                ],
                ['Reward', 'The amounts payable to a Job Seeker under Section 6'],
                ['Admin', 'Clickworker personnel who review content and manage the Platform'],
              ],
            },
          },
        ],
      },
      {
        h: 'The Services',
        items: [
          'Clickworker provides an online recruitment platform that lets Job Seekers build and publish resumes and apply to jobs, and lets Employers post jobs, find and unlock resumes, message candidates and manage applicants in a hiring pipeline (the **“Services”**).',
          '**Clickworker is a technology platform.** We are not an employer, recruitment agent or party to any employment or service contract between a Job Seeker and an Employer, and we do not guarantee that any Job Seeker will be hired or any Employer will find a suitable candidate.',
          'We may add, change, suspend or remove features, with notice where reasonable. Some features may be available only to one user type.',
        ],
      },
      {
        h: 'Accounts and Security',
        items: [
          'You must give true, accurate and complete registration information, keep it up to date, and keep only one account unless we agree otherwise.',
          'You are responsible for all activity under your account and for keeping your password and QR-login approvals secret. Tell us immediately of any unauthorized use. Accounts may not be sold, shared or transferred.',
          'Employers must make sure that only authorized staff use the account and that the contact person details are current.',
        ],
      },
      {
        h: 'Terms for Job Seekers',
        items: [
          '**Resumes.** You may create a Resume by completing the form or importing a PDF, DOCX or TXT file. You are responsible for its accuracy and for having the right to share everything in it.',
          '**Approval and publishing.** A Resume is published to the Talent Board only after you request publishing and Admin approves it. We may refuse, edit for formatting, unpublish or remove a Resume that is inaccurate, incomplete, duplicated or breaches the Code of Conduct.',
          '**Visibility.** You agree that, once published, Employers can see the preview we show, and after an Unlock can see your full name, photo, contact details and attached files, as explained in the Privacy Policy. You may unpublish at any time; this does not remove data an Employer has already lawfully obtained.',
          '**Free to use.** It costs nothing for a Job Seeker to register, publish a Resume or apply for jobs. No one at Clickworker will ask you for money to get a job.',
          '**Job choices.** You are solely responsible for deciding whether to apply for, accept or reject any job, and for checking an Employer before sharing personal documents or attending an interview.',
        ],
      },
      {
        h: 'Rewards for Job Seekers',
        items: [
          '**Resume reward.** Clickworker pays **US$0.10** for each Resume that you create and that is successfully made public (approved and published).',
          '**Unlock share.** When an Employer pays to Unlock your Resume, you receive **70%** of the Resume Price actually received by Clickworker for that Unlock. Free unlocks do not generate a share.',
          '**Payment.** Rewards are released monthly once your balance is at least **US$25**; smaller balances roll over. You must add a valid bank account in your own name as your payment method. Rewards are paid in US dollars, or the Riel equivalent where we choose, to that account. Bank charges, if any, are yours.',
          '**Eligibility and fraud.** Rewards are not earned on duplicate, fake, copied or low-quality Resumes, on self-unlocks, or on activity that breaches the Code of Conduct. We may withhold, reverse or recover Rewards obtained through fraud, error, chargeback or reversal of the underlying payment, and may suspend payouts during an investigation.',
          '**Taxes.** Rewards are not a salary and create no employment relationship. You are responsible for any taxes on them, and we may withhold or report amounts where the law requires.',
          '**Changes.** We may change reward rates or thresholds for future activity by giving at least 14 days’ notice on the Platform. Changes do not affect Rewards already earned.',
        ],
      },
      {
        h: 'Terms for Employers and HR Users',
        items: [
          '**Jobs.** You may post real vacancies, review applicants and manage them in the pipeline. We may review, edit for format, hold or remove any job post that appears inaccurate, discriminatory, misleading or unlawful.',
          '**Free unlocks.** New Employer accounts may receive a number of free Resume unlocks as shown on the Platform (currently 5). Free unlocks have no cash value, are non-transferable and may be changed or ended for new accounts at any time.',
          '**Paid unlocks.** To Unlock further Resumes, you open the Resume, press “Unlock full resume”, check the Resume Price, scan the Clickworker KHQR with a KHQR-supported banking app, pay the exact amount and enter the transaction ID. The Resume unlocks for your account once payment is confirmed.',
          '**What you get.** An Unlock gives your account access to the full Resume, contact details, CV file downloads and messaging, and lets you select that candidate. It is per Resume and per account, and cannot be shared with other companies.',
          '**Use of candidate data.** You may use unlocked data only for your own genuine recruitment of that candidate, and must follow the Privacy Policy (Section 11) and the Code of Conduct. You are responsible for your own compliance with the Labor Law and other laws on hiring.',
          '**No candidate fees; no circumvention.** You must not charge candidates fees, nor attempt to obtain Resume contact details without Unlocking them, nor use unlocked data to approach the candidate for anything other than the role.',
          '**Hiring decisions.** You alone decide whom to interview and hire, and you are solely responsible for contracts, wages, benefits, NSSF and tax obligations toward the people you hire.',
        ],
      },
      {
        h: 'Fees, Payments and Refunds',
        items: [
          'Resume Prices and any other fees are shown on the Platform in US dollars before you pay. Prices may change for future transactions. Unless stated, prices include the taxes that we are required to charge; otherwise taxes are added where applicable.',
          'Payments by KHQR are final once an Unlock is delivered. **Unlocks are not refundable** because the information is delivered immediately, except where: (a) you were charged twice for the same Resume; (b) the Resume was removed or found to be fake or fraudulent by Admin within 7 days of your Unlock; or (c) the law requires a refund. In those cases we will give a refund or a replacement unlock at our choice.',
          'You are responsible for entering a correct transaction ID. A transaction ID that is false, reused or not matched to a payment received will not unlock a Resume, and may lead to suspension.',
          'Unused paid unlocks have no expiry while your account is in good standing, and have no cash value.',
        ],
      },
      {
        h: 'Content and Intellectual Property',
        items: [
          '**Your content.** You keep ownership of the content you submit (Resumes, logos, job posts, messages). You give Clickworker a non-exclusive, worldwide, royalty-free licence to host, store, display, format and distribute it on the Platform and to the users you choose to share it with, solely to run and improve the Services, for as long as your content is on the Platform and for a reasonable period afterwards to complete backups and legal duties.',
          '**You promise** that your content is true, lawful, does not infringe others’ rights, and that you have the right to submit it, including any photo, document or third-party information.',
          '**Our property.** The Platform, its software, design, text, logos, templates and the Clickworker and ClickWorker names and marks belong to Clickworker or its licensors. You may not copy, reverse engineer, scrape, resell or create derivative works from them, except as the law allows.',
          '**Feedback.** If you give us suggestions, we may use them without obligation to you.',
        ],
      },
      {
        h: 'Acceptable Use',
        items: [
          'You must follow the Code of Conduct and all applicable laws. You must not misuse the Platform, including by scraping or automated bulk access, circumventing payment or access controls, uploading malicious code, or using it for any unlawful, deceptive or harmful purpose.',
        ],
      },
      {
        h: 'Privacy and Data Protection',
        items: [
          'We process personal data as set out in our Privacy Policy. Each Employer acts for itself in the way it uses candidate data it has unlocked, and must protect it with appropriate security and delete it when no longer needed for recruitment.',
          'If you learn of a data breach involving candidate data from the Platform, you must inform us at hr@clickworker.com.kh without delay.',
        ],
      },
      {
        h: 'Disclaimers',
        items: [
          'The Services are provided **“as is” and “as available”**. To the extent allowed by law, we do not promise that the Platform will be uninterrupted or error-free, or that any job post, Resume, Employer or Job Seeker is accurate, suitable, lawful or reliable.',
          'We try to review Resumes and jobs but we do not verify every statement, qualification or employer. You should do your own checks before hiring, applying, sharing documents or meeting anyone.',
          'Nothing here excludes liability that cannot be excluded under Cambodian law.',
        ],
      },
      {
        h: 'Limitation of Liability',
        items: [
          'To the extent permitted by law, Clickworker is not liable for indirect, incidental, special or consequential loss, or for loss of profits, business, reputation, data or opportunity, arising from the Services or from any dealings between users.',
          'Our total liability to you for any claim relating to the Services is limited to the greater of (a) the total fees you paid to Clickworker in the 12 months before the claim, or (b) in the case of a Job Seeker, the Rewards payable to you in that period, or US$100.',
        ],
      },
      {
        h: 'Indemnity',
        items: [
          'You agree to compensate Clickworker, its officers and staff for losses, claims and reasonable costs arising from your breach of this Agreement or the Code of Conduct, your unlawful use of the Platform, your content, or your use of candidate data, except to the extent caused by Clickworker’s own wrongdoing.',
        ],
      },
      {
        h: 'Suspension and Termination',
        items: [
          '**By you.** You may close your account at any time from your dashboard or by emailing hr@clickworker.com.kh. Unpaid Rewards at or above the payout threshold will be paid in the next cycle; amounts below the threshold are forfeited on closure unless the law requires otherwise.',
          '**By us.** We may suspend or terminate an account, remove content or withhold Rewards, with notice where reasonable, if you breach this Agreement or the Code of Conduct, create risk or harm for others or the Platform, do not respond to our reasonable requests, or if we must by law. We may also end the Services with at least 30 days’ notice.',
          '**Effect.** On termination your right to use the Platform ends. Sections that by their nature should continue (including payment, intellectual property, disclaimers, liability, indemnity and dispute resolution) remain in force.',
        ],
      },
      {
        h: 'Governing Law and Disputes',
        items: [
          'This Agreement is governed by the laws of the Kingdom of Cambodia.',
          'Please contact us first at hr@clickworker.com.kh so we can try to settle any dispute in good faith within 30 days. If it cannot be settled, the dispute will be submitted to the competent courts of Phnom Penh, Kingdom of Cambodia, unless the parties agree in writing to another method, such as mediation or arbitration.',
        ],
      },
      {
        h: 'General',
        items: [
          '**Changes.** We may update this Agreement by posting the new version with a new date, and for material changes giving at least 14 days’ notice by email or on the Platform. If you do not agree, you may close your account before the change takes effect; continued use afterwards means acceptance.',
          '**Entire agreement.** This Agreement, the Privacy Policy and the Code of Conduct are the entire agreement between you and Clickworker about the Services.',
          '**Severability and waiver.** If a provision is found unenforceable, the rest remains in force. Not enforcing a right is not a waiver of it.',
          '**Assignment.** You may not assign this Agreement without our consent. We may assign it to a successor of our business.',
          '**Notices.** We may send notices to your account email or through the Platform. You may send notices to hr@clickworker.com.kh.',
          '**Language.** If this Agreement is translated, the English version prevails unless the law requires otherwise.',
          '**Force majeure.** Neither party is liable for delay or failure caused by events outside its reasonable control.',
        ],
      },
    ],
    signature: {
      h: 'Acceptance',
      text: 'The parties accept this Agreement. Users who register online accept electronically by ticking the acceptance box, and this has the same effect as a signature. Signed copies are for users who need a hard copy.',
      left: 'For Clickworker Co., Ltd.',
      right: 'User (Job Seeker or Employer / HR)',
    },
  },
];
