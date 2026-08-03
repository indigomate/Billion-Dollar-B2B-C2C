/** Origin markets HIDI actively supports for seekers */
export const ORIGIN_COUNTRIES: {
  name: string;
  flag: string;
  iso: string;
  region: string;
}[] = [
  { name: "Nigeria", flag: "🇳🇬", iso: "ng", region: "West Africa" },
  { name: "Kenya", flag: "🇰🇪", iso: "ke", region: "East Africa" },
  { name: "Ghana", flag: "🇬🇭", iso: "gh", region: "West Africa" },
  { name: "South Africa", flag: "🇿🇦", iso: "za", region: "Southern Africa" },
  { name: "Zimbabwe", flag: "🇿🇼", iso: "zw", region: "Southern Africa" },
  { name: "Malawi", flag: "🇲🇼", iso: "mw", region: "Southern Africa" },
  { name: "Zambia", flag: "🇿🇲", iso: "zm", region: "Southern Africa" },
  { name: "Botswana", flag: "🇧🇼", iso: "bw", region: "Southern Africa" },
  { name: "Mozambique", flag: "🇲🇿", iso: "mz", region: "Southern Africa" },
  { name: "Namibia", flag: "🇳🇦", iso: "na", region: "Southern Africa" },
  { name: "Uganda", flag: "🇺🇬", iso: "ug", region: "East Africa" },
  { name: "Tanzania", flag: "🇹🇿", iso: "tz", region: "East Africa" },
  { name: "Ethiopia", flag: "🇪🇹", iso: "et", region: "East Africa" },
  { name: "Rwanda", flag: "🇷🇼", iso: "rw", region: "East Africa" },
  { name: "Burundi", flag: "🇧🇮", iso: "bi", region: "East Africa" },
  { name: "Somalia", flag: "🇸🇴", iso: "so", region: "East Africa" },
  { name: "Cameroon", flag: "🇨🇲", iso: "cm", region: "Central Africa" },
  { name: "Democratic Republic of the Congo", flag: "🇨🇩", iso: "cd", region: "Central Africa" },
  { name: "Senegal", flag: "🇸🇳", iso: "sn", region: "West Africa" },
  { name: "Côte d'Ivoire", flag: "🇨🇮", iso: "ci", region: "West Africa" },
  { name: "Sierra Leone", flag: "🇸🇱", iso: "sl", region: "West Africa" },
  { name: "Liberia", flag: "🇱🇷", iso: "lr", region: "West Africa" },
  { name: "Egypt", flag: "🇪🇬", iso: "eg", region: "North Africa" },
  { name: "Morocco", flag: "🇲🇦", iso: "ma", region: "North Africa" },
  { name: "Sudan", flag: "🇸🇩", iso: "sd", region: "North Africa" },
  { name: "India", flag: "🇮🇳", iso: "in", region: "South Asia" },
  { name: "Pakistan", flag: "🇵🇰", iso: "pk", region: "South Asia" },
  { name: "Bangladesh", flag: "🇧🇩", iso: "bd", region: "South Asia" },
  { name: "Philippines", flag: "🇵🇭", iso: "ph", region: "Southeast Asia" },
  { name: "Nepal", flag: "🇳🇵", iso: "np", region: "South Asia" },
  { name: "Sri Lanka", flag: "🇱🇰", iso: "lk", region: "South Asia" },
  { name: "Indonesia", flag: "🇮🇩", iso: "id", region: "Southeast Asia" },
  { name: "Vietnam", flag: "🇻🇳", iso: "vn", region: "Southeast Asia" },
];

/** Destination markets with sponsorship / skilled pathways */
export const DESTINATION_COUNTRIES: {
  name: string;
  flag: string;
  iso: string;
  visaRoutes: string[];
}[] = [
  {
    name: "United Kingdom",
    flag: "🇬🇧",
    iso: "gb",
    visaRoutes: [
      "UK Skilled Worker Visa (ISL)",
      "Health & Care Worker Route",
      "UK Global Talent Visa",
      "Graduate Visa → Skilled Worker",
    ],
  },
  {
    name: "Canada",
    flag: "🇨🇦",
    iso: "ca",
    visaRoutes: [
      "Express Entry (Healthcare Category)",
      "Express Entry (STEM Category)",
      "Provincial Nominee Program (PNP)",
      "Global Talent Stream",
    ],
  },
  {
    name: "Germany",
    flag: "🇩🇪",
    iso: "de",
    visaRoutes: [
      "EU Blue Card (High Skilled)",
      "Chancenkarte (Opportunity Card)",
      "Specialist / IT Visa",
      "Job Seeker Visa",
    ],
  },
  {
    name: "United States",
    flag: "🇺🇸",
    iso: "us",
    visaRoutes: ["H-1B Specialty Occupation", "O-1 Extraordinary Ability", "EB-2 NIW", "L-1 Intracompany"],
  },
  {
    name: "Australia",
    flag: "🇦🇺",
    iso: "au",
    visaRoutes: [
      "Skilled Independent (189)",
      "Skilled Nominated (190)",
      "Temporary Skill Shortage (482)",
      "Global Talent Independent",
    ],
  },
  {
    name: "Ireland",
    flag: "🇮🇪",
    iso: "ie",
    visaRoutes: ["Critical Skills Employment Permit", "General Employment Permit", "Stamp 4 / Stamp 1G"],
  },
  {
    name: "Netherlands",
    flag: "🇳🇱",
    iso: "nl",
    visaRoutes: ["Highly Skilled Migrant", "EU Blue Card", "Orientation Year (zoekjaar)"],
  },
  {
    name: "Sweden",
    flag: "🇸🇪",
    iso: "se",
    visaRoutes: ["Work Permit (skilled)", "EU Blue Card", "ICT Permit"],
  },
  {
    name: "United Arab Emirates",
    flag: "🇦🇪",
    iso: "ae",
    visaRoutes: ["Golden Visa", "Green Visa", "Employment Residence Visa"],
  },
  {
    name: "Saudi Arabia",
    flag: "🇸🇦",
    iso: "sa",
    visaRoutes: ["Premium Residency", "Work Visa (Iqama)", "Special Talent Visa"],
  },
  {
    name: "Singapore",
    flag: "🇸🇬",
    iso: "sg",
    visaRoutes: ["Employment Pass", "S Pass", "ONE Pass"],
  },
  {
    name: "New Zealand",
    flag: "🇳🇿",
    iso: "nz",
    visaRoutes: ["Skilled Migrant Category", "Accredited Employer Work Visa", "Green List Work Visa"],
  },
  {
    name: "France",
    flag: "🇫🇷",
    iso: "fr",
    visaRoutes: ["Passeport Talent", "EU Blue Card", "Salarié Qualifié"],
  },
  {
    name: "Portugal",
    flag: "🇵🇹",
    iso: "pt",
    visaRoutes: ["D3 Highly Qualified Activity", "Tech Visa", "Job Seeker Visa"],
  },
];

export function visaRoutesForDestination(destination: string): string[] {
  const found = DESTINATION_COUNTRIES.find((d) => d.name === destination);
  return found?.visaRoutes ?? ["Skilled Worker / Sponsorship Route"];
}

export function originNames(): string[] {
  return ORIGIN_COUNTRIES.map((c) => c.name);
}

export function destinationNames(): string[] {
  return DESTINATION_COUNTRIES.map((c) => c.name);
}

export function flagForCountry(name: string): string {
  const o = ORIGIN_COUNTRIES.find((c) => c.name === name);
  if (o) return o.flag;
  const d = DESTINATION_COUNTRIES.find((c) => c.name === name);
  return d?.flag ?? "🌍";
}

export function isoForCountry(name: string): string | null {
  const o = ORIGIN_COUNTRIES.find((c) => c.name === name);
  if (o) return o.iso;
  const d = DESTINATION_COUNTRIES.find((c) => c.name === name);
  return d?.iso ?? null;
}
