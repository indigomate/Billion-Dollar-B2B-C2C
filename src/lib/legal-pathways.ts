/** Corridor-specific legal checklist templates — operational guidance, not legal advice. */

export type WorkAuthStatus = 'unknown' | 'eu_citizen' | 'authorized' | 'needs_permit';

export type LegalMilestone =
  | 'not_started'
  | 'assessing'
  | 'docs_gathered'
  | 'filed'
  | 'approved';

export type LegalChecklistItem = {
  id: string;
  label: string;
  done: boolean;
  doc_type?: string;
};

export const LEGAL_DISCLAIMER =
  'HIDI provides career blueprints and workflow tools — not legal immigration advice. Licensed legal partners provide official counsel. Always verify requirements with a qualified professional.';

const POLAND_CHECKLIST: LegalChecklistItem[] = [
  { id: 'auth_status', label: 'Confirm work authorization status (EU citizen / permit holder / needs sponsorship)', done: false },
  { id: 'passport', label: 'Valid passport (6+ months validity)', done: false, doc_type: 'passport' },
  { id: 'degree', label: 'Degree certificate + apostille if required', done: false, doc_type: 'degree' },
  { id: 'route', label: 'Identify visa route: graduate permit, Type A work permit, or EU Blue Card', done: false },
  { id: 'employer_docs', label: 'Employer sponsorship letter or work permit application draft', done: false, doc_type: 'work_permit' },
  { id: 'contract', label: 'Review contract type (UoP vs B2B) before signing', done: false, doc_type: 'contract_draft' },
  { id: 'counsel', label: 'Consult licensed immigration lawyer if non-EU and employer-sponsored', done: false },
];

const UK_CHECKLIST: LegalChecklistItem[] = [
  { id: 'auth_status', label: 'Confirm eligibility for Skilled Worker or Health & Care route', done: false },
  { id: 'passport', label: 'Valid passport', done: false, doc_type: 'passport' },
  { id: 'cos', label: 'Certificate of Sponsorship (CoS) from licensed employer', done: false, doc_type: 'work_permit' },
  { id: 'english', label: 'English language requirement evidence (IELTS/OET/etc.)', done: false },
  { id: 'maintenance', label: 'Maintenance funds or employer certification', done: false },
  { id: 'contract', label: 'Review employment contract and start date', done: false, doc_type: 'contract_draft' },
  { id: 'counsel', label: 'Book licensed UK immigration solicitor for complex cases', done: false },
];

const GENERIC_CHECKLIST: LegalChecklistItem[] = [
  { id: 'auth_status', label: 'Confirm your work authorization status for this corridor', done: false },
  { id: 'passport', label: 'Valid passport and identity documents', done: false, doc_type: 'passport' },
  { id: 'qualifications', label: 'Qualification credentials and translations if needed', done: false, doc_type: 'degree' },
  { id: 'employer', label: 'Employer sponsorship or work permit requirements documented', done: false, doc_type: 'work_permit' },
  { id: 'contract', label: 'Review offer letter / contract before signing', done: false, doc_type: 'contract_draft' },
  { id: 'timeline', label: 'Map visa/permit timeline against offer start date', done: false },
  { id: 'counsel', label: 'Request counsel from a licensed legal partner if unsure', done: false },
];

function cloneChecklist(items: LegalChecklistItem[]): LegalChecklistItem[] {
  return items.map((i) => ({ ...i, done: false }));
}

export function resolveLegalChecklist(destinationCountry: string): LegalChecklistItem[] {
  const c = destinationCountry.toLowerCase();
  if (c.includes('poland') || c.includes('pl')) return cloneChecklist(POLAND_CHECKLIST);
  if (c.includes('uk') || c.includes('united kingdom') || c.includes('britain')) {
    return cloneChecklist(UK_CHECKLIST);
  }
  if (c.includes('germany') || c.includes('de')) return cloneChecklist(GENERIC_CHECKLIST);
  if (c.includes('canada') || c.includes('ca')) return cloneChecklist(GENERIC_CHECKLIST);
  if (c.includes('usa') || c.includes('united states')) return cloneChecklist(GENERIC_CHECKLIST);
  return cloneChecklist(GENERIC_CHECKLIST);
}

export function legalChecklistProgress(items: LegalChecklistItem[]): number {
  if (!items.length) return 0;
  const done = items.filter((i) => i.done).length;
  return Math.round((done / items.length) * 100);
}

export const WORK_AUTH_LABELS: Record<WorkAuthStatus, string> = {
  unknown: 'Not set',
  eu_citizen: 'EU / EEA / Swiss citizen',
  authorized: 'Already authorized to work',
  needs_permit: 'Needs work permit / visa',
};

export const LEGAL_MILESTONE_LABELS: Record<LegalMilestone, string> = {
  not_started: 'Not started',
  assessing: 'Assessing requirements',
  docs_gathered: 'Documents gathered',
  filed: 'Visa / permit filed',
  approved: 'Visa / permit approved',
};
