import { and, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { jobOpportunities } from "../../db/schema";
import { locationFilterTerms } from "./job-intelligence";

function ilikeSafe(term: string): string {
  return term.replace(/[%_\\]/g, "").trim();
}

/** Destination needles for SQL so UK listings in Lincoln/Cambridge still match. */
export function corridorIlikeNeedles(destination?: string | null): string[] {
  return locationFilterTerms(String(destination || "").trim())
    .map(ilikeSafe)
    .filter((term) => term.length >= 3)
    .slice(0, 24);
}

/**
 * SQL lane for one seeker: industry families (plus unclassified rows to classify later)
 * and destination corridor across location, title, and description.
 */
export function jobLaneSqlConditions(opts: {
  families: string[];
  destination: string;
}): SQL | undefined {
  const conditions: SQL[] = [];
  if (opts.families.length) {
    const familyMatch = or(
      inArray(jobOpportunities.occupationFamily, opts.families),
      isNull(jobOpportunities.occupationFamily)
    );
    if (familyMatch) conditions.push(familyMatch);
  }
  const needles = corridorIlikeNeedles(opts.destination);
  if (needles.length) {
    const matches = needles.flatMap((term) => [
      ilike(jobOpportunities.location, `%${term}%`),
      ilike(jobOpportunities.title, `%${term}%`),
      sql`left(${jobOpportunities.description}, 2000) ILIKE ${"%" + term + "%"}`,
    ]);
    const corridorMatch = or(...matches);
    if (corridorMatch) conditions.push(corridorMatch);
  }
  if (conditions.length === 0) return undefined;
  if (conditions.length === 1) return conditions[0];
  return and(...conditions);
}
