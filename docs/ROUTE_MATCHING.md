# Route matching — how seekers and earners connect

A **route** is HIDI's unit of connection:

```
origin country  →  destination country  ·  industry track
Zimbabwe        →  United Kingdom       ·  Software & IT
```

A seeker picks exactly one route. An earner serves one or more: their own
relocation plus the route of every approved blueprint they publish. **A seeker
only ever sees earners, blueprints, mentors and matches on their own route**
unless they deliberately widen to "All routes".

Everything below goes through one module, `src/lib/route.ts`, so the rule is
identical on the client and the server.

## 1. The model (`src/lib/route.ts`)

| Function | Purpose |
| --- | --- |
| `normalizeCountry` | `"uk"`, `"GB"`, `"United kingdom "`, `"London, United Kingdom"` → `"United Kingdom"` |
| `normalizeTrack` | `"tech"`, `"Software & IT"`, `"Senior Nurse @ NHS"` → canonical `TrackId` (`it`, `healthcare`, `finance`, `engineering`, `education`, `trades`, `hospitality`, `logistics`, `other`) |
| `seekerRouteFromOnboarding` | Reads a seeker's onboarding blob (all historical key spellings) |
| `earnerProfileRoute` | Reads an earner's onboarding blob. Their `currentCountry` is the **destination** (where they landed), never the origin |
| `blueprintRoute` | Route a blueprint is sold on: `submission.origin_country → target_country · industry_track` |
| `routeMatch(seeker, offer)` | `exact` (origin + destination + track) > `corridor` (origin + destination) > `destination` > `none` |
| `bestRouteMatch(seeker, offers[])` | An earner with several routes is judged by their best one |
| `isOnRoute(level)` | What a seeker sees by default: `exact` and `corridor` only |

`TRACKS[].label` is the same vocabulary as `INDUSTRY_TRACKS` in
`src/lib/blueprint-submission.ts`, so blueprint tracks normalise losslessly.

## 2. Where the route is captured

| Surface | Seeker | Earner |
| --- | --- | --- |
| Onboarding step 1 | Origin, destination, **track (required)**, visa pathway | Home country **(required)**, landing country, **track (required)**, role, visa used |
| Settings → "Your route" / "Route you guide on" | Origin, destination, track | Home country, landing country (also mirrored to `currentCountry`), track |
| Blueprint submission form | — | Origin, destination, track per listing; pre-filled from the earner's profile route |
| Landing-page pathway finder | `hidi_pathway_prefs` seeds onboarding (origin, destination, `tech/finance/healthcare` → normalised) | — |

Stored keys on `profiles.onboarding_data`: `origin_country`, `destination_country`,
`industry_track` (canonical id). Earners additionally keep `currentCountry`.

## 3. Where the route is enforced (server)

All in `src/server/lib/data-plane.ts` and `src/server/routes/marketplace.ts`.

| Endpoint | Behaviour |
| --- | --- |
| `GET /api/marketplace/blueprints` | Signed-in seeker with a route → `scope=route` by default: only `exact`/`corridor` listings, sorted exact-first, each annotated with `route_match`. `scope=all` returns everything (still annotated). Anonymous callers and `mine=1` are untouched. Response carries `scope`, `seeker_route`, `total_all_routes`. |
| `GET /api/marketplace/earners` | Same scoping for the mentor directory. Each earner carries `routes[]` (profile + live blueprints) and `route_match`. |
| `POST /api/jobs/match` (`src/server/lib/matching.ts`) | Route is the dominant score signal (`exact` +40, `corridor` +28, `destination` +14). A seeker with a route is **never** shown a blueprint for another destination. Each match returns `route_match` and `route`. |
| `GET /api/marketplace/earner/routes` | The earner's routes with seeker demand (`seekers` on the corridor, `exact` on the full route). |
| `reviewBlueprint(approved)` | Fires `route_blueprint_published` notifications to every seeker on that route ("New on your route: …"). |

Helpers: `getSeekerRoute`, `getEarnerRoutes`, `getRoutesForEarners`,
`getRouteDemand`, `listSeekerIdsOnRoute`, `notifySeekersOfNewBlueprint`,
`routeOfBlueprintRow`.

Pending/rejected blueprints never contribute a route — an earner becomes
visible on a blueprint's route only after manual approval.

## 4. Where the route is shown (client)

| Surface | Component | What changed |
| --- | --- | --- |
| Header pill | `shell/CorridorBar.tsx`, `shell/MobileMoreSheet.tsx` | Reads the route role-aware (earners: home → landed) |
| Seeker → Marketplace | `seeker/SeekerMarketplace.tsx` | `RouteScopeBar` ("My route" / "All routes", "N more on other routes"), origin → destination on each card, `RouteMatchChip`, route-aware empty state; destination dropdown only when browsing all routes |
| Seeker → Mentors | `seeker/SeekerConsultations.tsx` | Same scope bar, route chips per earner, only on-route earners are bookable by default |
| Seeker → Messages directory | `shared/MessagesPage.tsx` | Directory is the route-scoped earner list; subtitle shows the earner's route |
| Seeker → Overview | `seeker/SeekerOverview.tsx` | "Blueprints on your route" with match chips; empty state names the route |
| Seeker → Jobs | `seeker/SeekerOpportunities.tsx` | Location defaults to the route destination; header shows the full route incl. track |
| Seeker → Library | `seeker/SeekerLibrary.tsx` | Looks up owned blueprints across all routes (a purchase made under "All routes" must still open) |
| Earner → Overview | `earner/RoutesServedCard.tsx`, `earner/EarnerOverview.tsx` | "Routes you serve" with seeker counts per route; approval checklist step "Set the route you guide on" |
| Earner → Blueprints | `earner/EarnerBlueprints.tsx`, `earner/BlueprintSubmissionForm.tsx` | New blueprint pre-fills origin/destination/track from the profile route |
| Notifications | `lib/notification-routes.ts` | `route_blueprint_published` → `/dashboard/marketplace` |
| Shared UI | `shared/RouteScope.tsx`, `ui/TrackSelect.tsx` | Scope bar, match chip, empty copy, track picker |

## 5. End-to-end flow

```
Earner onboarding ──► profile route (home → landed · track)
        │
        ├─► Blueprint submitted (origin, destination, track) ── pending ──► Admin approves
        │                                                                     │
        │                                                     profileVerified = true
        │                                                     route lights up ──► notify seekers on route
        ▼
Earner routes = profile route ∪ approved blueprint routes
        ▲
        │  routeMatch / bestRouteMatch
        ▼
Seeker route (origin → destination · track) ──► Marketplace · Mentors · Messages · Matches · Jobs
                                                (route scope by default, "All routes" on demand)
```

## 6. Edge cases handled

- **Seeker has no route** → every list returns `scope=all` with an amber "Set my route" bar; matcher recommends setting one.
- **Earner has no profile route** → still visible via approved blueprints; overview shows an amber warning and the checklist step stays open.
- **Track missing on one side** → `corridor` match (still shown), never `exact`.
- **Country spelling drift** (`UK` vs `United Kingdom`, ISO codes, "City, Country") → normalised before comparison, in SQL prefilter (`lower(destination) = ANY(...)`) and in JS.
- **Off-route purchase** → Library resolves it; Overview/Marketplace still scope to the route.
- **Route changed in Settings** → all lists re-scope on next load; mentors page re-selects a listed earner if the previous pick dropped off.
- **Legacy earner blob** (`currentCountry` only) → read as destination with empty origin, so they are never mis-shown as "from United Kingdom".

## 7. Not yet done (suggested next steps)

- Persist `origin_country` / `industry_track` as first-class columns and index them, so demand counts and route pings scale past the current 5 000-row scan.
- Weekly "seekers on your route" digest for earners; weekly "new on your route" digest for seekers.
- Route-aware lawyer directory (legal partners by destination jurisdiction).
- Allow seekers to save a second route (e.g. UK and Canada) with a route switcher in the header.
