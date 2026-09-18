import { htmlToPlainText } from "../plain-text";

type CoverLetterProfile = {
  targetRole?: string;
  destinationCountry?: string;
  skills?: string[];
};

export function buildCoverLetter(opts: {
  profile: CoverLetterProfile;
  title: string;
  company: string;
  location?: string | null;
  insights?: string[];
}): string {
  const name = "the hiring team";
  const role = opts.profile.targetRole || opts.title;
  const dest = opts.profile.destinationCountry;
  const skills = (opts.profile.skills ?? []).slice(0, 5).join(", ");
  const insight = htmlToPlainText(opts.insights?.[0]);
  return [
    `Dear ${name},`,
    "",
    `I am applying for the ${opts.title} role at ${opts.company}. My target corridor is ${
      dest || "this market"
    }, and I am aiming at ${role} work.`,
    skills ? `Relevant strengths I can defend: ${skills}.` : null,
    insight ? insight : null,
    opts.location ? `I am confirming location fit against ${opts.location}.` : null,
    "",
    "I have attached a tailored CV. I would welcome a conversation about how I can contribute.",
    "",
    "Kind regards",
  ]
    .filter((line) => line !== null)
    .join("\n");
}
