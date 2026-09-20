import { and, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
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

function destinationPlaceMatch(destination: string): SQL | undefined {
  const needles = corridorIlikeNeedles(destination);
  if (!needles.length) return undefined;
  const matches = needles.flatMap((term) => [
    ilike(jobOpportunities.location, `%${term}%`),
    ilike(jobOpportunities.title, `%${term}%`),
    sql`left(${jobOpportunities.description}, 2000) ILIKE ${"%" + term + "%"}`,
  ]);
  return or(...matches);
}

function openRemoteMatch(): SQL | undefined {
  return and(
    eq(jobOpportunities.remoteFlag, true),
    or(
      isNull(jobOpportunities.location),
      ilike(jobOpportunities.location, "%worldwide%"),
      ilike(jobOpportunities.location, "%anywhere%"),
      ilike(jobOpportunities.location, "%global%"),
      ilike(jobOpportunities.location, "%international%"),
      sql`lower(trim(${jobOpportunities.location})) in ('remote', 'fully remote', 'distributed')`
    )
  );
}

/**
 * SQL lane for one seeker: industry families (plus unclassified rows to classify later)
 * and a presence slice — destination on-site/locked-remote, open remote, or both.
 */
export function jobLaneSqlConditions(opts: {
  families: string[];
  destination: string;
  lane?: "all" | "destination" | "open_remote";
}): SQL | undefined {
  const lane = opts.lane ?? "all";
  const conditions: SQL[] = [];
  if (opts.families.length) {
    const familyMatch = or(
      inArray(jobOpportunities.occupationFamily, opts.families),
      isNull(jobOpportunities.occupationFamily)
    );
    if (familyMatch) conditions.push(familyMatch);
  }
  const placeMatch = destinationPlaceMatch(opts.destination);
  const remoteMatch = openRemoteMatch();
  let presence: SQL | undefined;
  switch (lane) {
    case "destination":
      presence = placeMatch;
      break;
    case "open_remote":
      presence = remoteMatch;
      break;
    case "all":
      presence = placeMatch && remoteMatch ? or(placeMatch, remoteMatch) : placeMatch || remoteMatch;
      break;
    default: {
      const exhaustive: never = lane;
      return exhaustive;
    }
  }
  if (presence) conditions.push(presence);
  if (conditions.length === 0) return undefined;
  if (conditions.length === 1) return conditions[0];
  return and(...conditions);
}
