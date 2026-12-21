# Implementation Plan — Free-Tier-Only

## Budget rule

Every milestone must remain usable without a paid plan. Default to local development and open-source components. Free hosted tiers are optional convenience, not hard dependencies. No automatic paid AI fallback, no paid transcript service, and no required managed Redis.

## Milestone 0 — repository foundation
- [x] Product scope and architecture documented
- [x] Free-tier-only constraint documented
- [ ] Workspace, linting, type checking, and CI
- [ ] Environment validation and safe example configuration

## Milestone 1 — frontend prototype
- [x] Next.js App Router + TypeScript
- [ ] Premium responsive landing page (dashboard shell is implemented; dedicated marketing page remains)
- [x] Playlist import and preference onboarding (basic URL import; preference onboarding pending)
- [x] Dashboard and current checkpoint (interactive demo data)
- [ ] Interactive roadmap graph (current roadmap is an expandable module list; graph is pending)
- [x] Learning workspace with YouTube embed, per-lesson notes, completion tracking, and lesson navigation (tutor panel pending)
- [x] Demo data mode so UI works without API keys

## Milestone 2 — free playlist ingestion
- [x] YouTube Data API metadata adapter
- [x] Playlist ID parsing and pagination (capped at 500 videos per import)
- [ ] Metadata caching within applicable policy requirements
- [ ] Quota/error states and per-user limits
- [x] Transcript paste and local TXT/SRT/VTT file import for creator-authorized/user-provided text
- [x] Explicit transcript upload and paste workflow; no scraping dependency

## Milestone 3 — local AI curriculum
- [ ] Provider interface
- [x] Ollama local inference adapter for transcript-grounded lesson Q&A
- [ ] Deterministic demo provider (no API key)
- [ ] Structured output schemas and validation
- [x] Transcript-grounded key-concept extraction with basic duplicate avoidance and structured output validation.\n- [ ] Concept evidence links and prerequisite graph visualization.
- [x] Prerequisite dependency ordering with cycle/ambiguity warning
- [ ] Human-editable curriculum (roadmap generation is implemented; editing controls pending)
- [ ] Local embedding/retrieval as an optional enhancement

## Milestone 4 — planning and progress
- [ ] Daily planner constrained by available study minutes
- [ ] Activity completion and learning sessions
- [ ] Adaptive remaining-time estimate with explanations
- [ ] Rescheduling that preserves completed work
- [ ] Assessments and revision reminders

## Milestone 5 — free-tier deployment and hardening
- [ ] Local Docker Compose setup for PostgreSQL and app
- [ ] Optional Supabase Free database/auth instructions
- [ ] Optional eligible Vercel Hobby deployment instructions
- [ ] PostgreSQL-backed job worker; no mandatory Redis
- [ ] Authentication and tenant isolation tests
- [ ] Rate limits, quota controls, and structured logging
- [ ] Accessibility, responsive, integration, and end-to-end tests
- [ ] Verify provider terms and free-tier quotas before each release

## Acceptance criteria

- The app boots locally without paid credentials.
- Demo mode can generate and explore a sample roadmap.
- Playlist metadata import works when a YouTube API key is configured.
- AI generation works locally when Ollama is configured.
- Missing transcript content is visible and does not block metadata-only roadmap generation.
- No feature silently sends data to a paid provider.
- No required dependency has a paid-only service requirement.


## Latest implementation update
- [x] Playlist import now calls a roadmap-generation endpoint after retrieving public playlist metadata.
- [x] A deterministic metadata-based roadmap groups videos into chapters of up to five lessons and preserves playlist order.
- [x] Import completion opens the My Roadmap view and replaces the demo curriculum with the imported playlist outline.
- [x] Local Ollama-powered concept extraction and prerequisite-aware lesson sequencing are available when authorized transcripts are supplied for at least two lessons. The metadata-only playlist outline remains unchanged until the learner explicitly generates a concept roadmap.


## Learning workspace implementation
- [x] Embed imported YouTube videos in a lesson player using privacy-enhanced YouTube embeds.
- [x] Add previous/next lesson navigation and a curriculum lesson list.
- [x] Add per-lesson notes saved in browser localStorage.
- [x] Add lesson completion toggle and progress integration.
- [x] Add transcript-grounded local tutor panel using user-provided transcript text and Ollama.\n- [ ] Add transcript-grounded summaries and revision-note generation.


## Local tutor milestone
- [x] Add a transcript-grounded lesson Q&A endpoint using the local Ollama API.
- [x] Add transcript and question inputs to the Learning Space; transcript text is held in browser memory and is not persisted.
- [x] Enforce transcript and question size limits and provide explicit Ollama connection errors.
- [x] Do not use a cloud AI fallback; configure OLLAMA_BASE_URL and OLLAMA_MODEL locally.
- [x] Add transcript file upload and browser-local persistence for transcripts, notes, and generated study guides.
