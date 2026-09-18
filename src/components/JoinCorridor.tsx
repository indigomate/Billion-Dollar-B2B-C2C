import { useEffect, useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { SEEKER_PLANS, formatMonthlyPrice } from "../config/pricing";
import { REFERRAL_REWARD_TOKENS, mergePathwayPrefs, parseCorridorSlug } from "../lib/referral";
import { routeLabel, makeRoute } from "../lib/route";
import { SeoPageLayout, SignupCta } from "./seo/SeoPageLayout";

export function JoinCorridor() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const corridor = useMemo(() => parseCorridorSlug(slug), [slug]);
  const ref = searchParams.get("ref") || "";

  useEffect(() => {
    mergePathwayPrefs({
      origin: corridor?.origin,
      destination: corridor?.destination,
      track: corridor?.track,
      ref: ref || undefined,
    });
  }, [corridor?.origin, corridor?.destination, corridor?.track, ref]);

  const route = makeRoute(corridor?.origin, corridor?.destination, corridor?.track);
  const label = corridor ? routeLabel(route, { withTrack: true }) : "your corridor";
  const starter = SEEKER_PLANS.starter;
  const signupQs = new URLSearchParams();
  if (corridor?.origin) signupQs.set("origin", corridor.origin);
  if (corridor?.destination) signupQs.set("destination", corridor.destination);
  if (corridor?.track) signupQs.set("track", corridor.track);
  if (ref) signupQs.set("ref", ref);
  const signupHref = `/signup${signupQs.toString() ? `?${signupQs.toString()}` : ""}`;

  return (
    <SeoPageLayout
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Join", href: "/join" },
      ]}
    >
      <p className="text-xs font-bold uppercase tracking-widest text-[#107A65] mb-3">Corridor invite</p>
      <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight font-display text-[#0F2934] leading-tight mb-4">
        Live roles on the {label} path
      </h1>
      <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-3xl mb-6">
        Someone already on this corridor sent you HIDI. Open listing is free. A deep report and an industry CV
        fit on Free. Apply with HIDI is on {starter.name} at {formatMonthlyPrice(starter.priceCents)}.
      </p>
      <p className="text-sm text-gray-600 leading-relaxed max-w-3xl mb-8">
        When you start {starter.name}, you both get {REFERRAL_REWARD_TOKENS} tokens — enough for another report, CV,
        and apply.
      </p>
      <div className="flex flex-wrap gap-3 mb-10">
        <Link
          to={signupHref}
          className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#0F2934] text-white text-sm font-semibold"
        >
          Join this corridor
        </Link>
        <Link
          to="/jobs"
          className="inline-flex items-center justify-center px-5 py-3 rounded-xl border border-gray-200 text-sm font-semibold text-[#0F2934]"
        >
          Browse open listings
        </Link>
      </div>
      <SignupCta label="Create a seeker account — Open listing stays free. Apply with HIDI is on Starter." />
    </SeoPageLayout>
  );
}
