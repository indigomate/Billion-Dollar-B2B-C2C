import { Corridor } from '../types';

export const CORRIDORS: Corridor[] = [
  {
    id: 'ng-ke-uk',
    origin: 'Nigeria / Kenya',
    destination: 'United Kingdom',
    visaRoute: 'Skilled Worker Visa (Immigration Salary List)',
    description: 'Nursing, allied health, IT, software engineering, financial auditing & management roles.',
    category: 'Healthcare',
    priority: 1,
  },
  {
    id: 'ng-gh-ca',
    origin: 'Nigeria / Ghana',
    destination: 'Canada',
    visaRoute: 'Express Entry Category-Based Draws',
    description: 'Healthcare professionals, tech leads, STEM practitioners & skilled trade specialists.',
    category: 'Tech & Engineering',
    priority: 2,
  },
  {
    id: 'ke-gh-de',
    origin: 'Kenya / Ghana',
    destination: 'Germany',
    visaRoute: 'EU Blue Card & Opportunity Card (Chancenkarte)',
    description: 'Engineering, IT specialists (including 3+ yrs experience route), & industrial ops.',
    category: 'Tech & Engineering',
    priority: 3,
  },
];

export const LEGAL_COMPLIANCE_NOTICE = {
  title: 'Strict Practice & Ethics Boundary',
  earnerRole: 'Earners share personal experience ("here is what I did and my actual timeline"). Earners do not provide legal advice.',
  legalPartnerRole: 'Licensed immigration lawyers / accredited firms provide legal counsel, document verification, and official visa filings.',
  barEthicsRule: 'Lawyer listing pricing is strictly flat-subscription based. HIDI never charges per-referral commissions or splits legal fees, maintaining strict bar ethics compliance across jurisdictions.'
};
