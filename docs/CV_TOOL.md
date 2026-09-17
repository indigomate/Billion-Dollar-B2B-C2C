# HIDI CV — the CV as a first-class tool

Today the CV lives inside one modal on a job card: paste text, scan, spend 20
tokens, download markdown. PDF and Word files are refused. Nothing else in
the app knows the CV exists.

This document is the plan (and the record of what shipped) for turning that
modal into a full-stack tool that the whole seeker journey runs on.

## Principle

**One master CV, many tailored versions, everywhere.**

- The **master CV** is the seeker's truth: uploaded once (PDF, Word, text or
  markdown), parsed into a structured document, edited in place, scored for
  health, and exported to PDF/DOCX. It is free.
- **Tailored versions** are per-job rewrites of the master. Building one
  **always runs (or reuses) a deep report first**, then uses that dossier —
  must-haves, ATS keywords, rewrite brief — plus the uploaded CV and the job
  description. Keywords that are not on the source CV stay off the document.
  Export is Word (`.docx`) or PDF, ATS-safe. First build costs the deep report
  (10) if you do not already have one, plus the tailored CV (20). Rebuilds
  from the same upload are free.
- Every other surface — job matching, the job card, the overview, the
  application tracker — reads from the master CV rather than asking the user
  to paste text again. HIDI never invents employers, dates or metrics.

## Data model

`seeker_cv_vault` (one row per seeker) grows from `{source_text, parsed}` to:

| Column | Type | Purpose |
|--------|------|---------|
| `source_text` | text | Extracted plain text (what the parser and the LLM read) |
| `parsed` | jsonb | `ParsedCv` from the rules parser (kept for diagnostics) |
| `document` | jsonb | `TailoredCvDocument` — the editable master. Starts as the parsed CV, then reflects user edits |
| `file_name`, `file_type`, `file_size` | text / text / integer | Metadata of the last upload (the binary is not stored; the text is) |
| `health` | jsonb | `CvHealth` — last computed score and checklist |
| `version` | integer | Increments on every upload or save; tailored CVs record which version they came from |
| `updated_at` | timestamptz | |

`job_cvs` (per-job tailored versions) is unchanged; the versions list joins it
to `job_opportunities` for title/company.

Migration: `drizzle/0014_cv_tool.sql` plus idempotent patches in
`ensure-schema.ts` (all `ADD COLUMN IF NOT EXISTS`, no data loss).

## Server

`src/server/lib/cv/`

- `extract-text.ts` — `extractCvText({ fileName, mimeType, buffer })`:
  PDF via `unpdf` (pdf.js, lines rebuilt from glyph positions), DOCX via `mammoth`, `.txt/.md` as UTF-8. Rejects
  legacy `.doc`, files over 8 MB, and files that yield under 200 characters
  (scanned images) with actionable messages.
- `health.ts` — pure, shared with the client (`src/lib/cv/health.ts`):
  `scoreCvHealth(document, { targetRole, track, destination })` returns a
  0–100 score, a band (`strong | solid | needs-work | thin`) and a checklist
  of `{ id, ok, label, hint, weight }`: contact line, headline, summary
  length, 3+ roles or an explanation, dated roles, quantified bullets
  (numbers/%/currency), bullets per role, skills count and overlap with the
  seeker's track vocabulary, education present, length band, and
  destination-specific hygiene (no photo/DOB/marital status for UK/CA/DE/US
  applications). Deterministic — no tokens, no LLM.
- `export.ts` — `cvToPdf(document)` with `pdfkit` (Helvetica, single column,
  ATS-safe: real text, no tables/columns/images) and `cvToDocx(document)`
  with `docx` (headings + bullets, so recruiters can edit).

`src/server/routes/cv.ts` mounted at `/api/cv` (all authenticated, all free
except where noted):

| Method | Path | Does |
|--------|------|------|
| GET | `/api/cv` | Master CV: `{ vault, health, versionsCount }` |
| POST | `/api/cv/upload` | JSON `{ fileName, mimeType, contentBase64 }` → extract → parse → save as master (version+1) → health |
| POST | `/api/cv/text` | Same as upload for pasted text |
| PUT | `/api/cv` | Save edited `document` (version+1, health recomputed) |
| GET | `/api/cv/health` | Recompute health against the current profile |
| GET | `/api/cv/versions` | Tailored CVs joined with job title/company/status |
| GET | `/api/cv/export?format=pdf\|docx\|md[&jobId=]` | Download master (or a tailored version) |

Existing per-job routes stay. `POST /api/jobs/:id/cv/generate` now falls back
to the master CV's text when the request carries none, so the job card can
say "using your master CV" and skip the paste box.

**Job matching reads the CV.** `profileFromOnboarding()` rarely has skills;
`listJobs` and the single-job score now merge the master CV's skills into the
seeker profile so match scores reflect what the seeker can actually do.

## Client

`src/lib/cv/api.ts` — typed client for the routes above; base64 upload helper.

`/dashboard/cv` (**CvStudio**, seeker nav "Find work → CV"):

1. **Upload / paste** — drop zone accepting `.pdf .docx .txt .md` with the
   file name, size and "parsed N roles / M skills" feedback. Replace at any
   time; version increments.
2. **Health panel** — score ring, band, the checklist with hints, and
   "what to fix first". Recomputes on save. Route-aware copy
   ("UK recruiters expect…").
3. **Structured editor** — name, headline, contact, location, summary, skills
   (chips), experience (title / company / dates / bullets with add, remove,
   reorder), education, additional. Autosave-on-blur with a version badge.
4. **Export** — PDF, Word, Markdown; ATS note.
5. **Tailored versions** — every job CV with title, company, date, status
   chip, open-in-job, download PDF.

Integration points:

- **Seeker overview** — "Your CV" card: score + one hint, or "Upload your CV"
  empty state. Sits beside the jobs/blueprints/mentors stats.
- **Job card → CV builder** — file drop now accepts PDF/Word (goes through
  `/api/cv/upload`, which also sets the master); pasting text seeds the master
  too. If a master exists the panel shows "Using your master CV · v3 · health
  71/100 · updated 2h ago" with a link to the studio and no paste box, with an
  escape hatch to use different text for one job.
- **Job tracker** — each application with a `cvId` downloads the tailored PDF;
  without one it deep-links to the builder (`/dashboard/opportunities?job=<id>&panel=cv`).
- **Mobile** — the CV page appears in the "More" sheet through nav-config.

## Token policy

| Action | Cost |
|--------|------|
| Upload, parse, edit, health, export master CV | Free |
| Tailored CV per job | 20 tokens (unchanged, `tailored_cv`) |
| Application package (report + CV + cover letter) | unchanged |

## Later (not in this pass)

- Store the original binary in Cloudinary for a "download original" link.
- Compare master CV against an unlocked blueprint's sample CV.
- LLM-assisted bullet rewriter inside the studio (would be a token action).
- Earner verification reuses the upload endpoint for credential CVs.
