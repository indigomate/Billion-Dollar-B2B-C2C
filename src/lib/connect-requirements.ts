/** Human copy for Stripe Connect requirement keys the earner can act on. */

const LABELS: [RegExp, string][] = [
  [/external_account/, "Add a bank account for payouts"],
  [/verification\.document|identity_document/, "Upload a government ID"],
  [/dob/, "Confirm your date of birth"],
  [/address/, "Confirm your home address"],
  [/id_number|ssn_last_4|tax_id/, "Add your tax or national ID number"],
  [/phone/, "Add a phone number"],
  [/email/, "Confirm your email"],
  [/tos_acceptance/, "Accept Stripe's terms"],
  [/business_profile/, "Describe what you sell"],
  [/first_name|last_name|individual\./, "Complete your personal details"],
];

export function describeConnectRequirement(key: string): string {
  for (const [re, label] of LABELS) {
    if (re.test(key)) return label;
  }
  return key.replace(/[._]/g, " ");
}

export function describeConnectRequirements(keys: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const k of keys) {
    const label = describeConnectRequirement(k);
    if (seen.has(label)) continue;
    seen.add(label);
    out.push(label);
  }
  return out;
}

export type ConnectStep = "not_linked" | "incomplete" | "ready";

export function connectStep(status: {
  linked: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  requirements: string[];
}): ConnectStep {
  if (!status.linked) return "not_linked";
  if (status.payouts_enabled && status.requirements.length === 0) return "ready";
  return "incomplete";
}
