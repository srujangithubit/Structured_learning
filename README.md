# LearnOS — Adaptive YouTube Learning

Turn a YouTube playlist into a structured, personalized learning journey.

## Non-negotiable budget constraint

**The project must be buildable and runnable on free tiers only. No paid API, subscription, hosted database, AI inference, or deployment dependency is required by the MVP.** Free-tier quotas and terms can change; the application must degrade gracefully and never silently switch to a paid service.

The default development path is local-first:
- Run the Next.js application locally.
- Use PostgreSQL locally (or Supabase Free for a hosted prototype).
- Use local Ollama for AI inference when available; provide deterministic demo mode so the product remains usable without an AI provider.
- Use YouTube Data API's standard quota for playlist metadata.
- Do not require Redis or a hosted queue for the MVP; use a PostgreSQL-backed job table and a local worker.
- Do not require a paid transcript API. Accept creator-authorized/user-provided transcript files and clearly label videos without transcript content.

## Product direction

LearnOS analyzes playlist metadata and available, authorized transcripts to create:
- A concept-oriented curriculum and prerequisite graph
- A personalized roadmap based on goals, experience, and available study time
- Daily checkpoints with video, practice, revision, and assessment activities
- An adaptive timeline recalculated from real completion and assessment signals

## Free-only MVP architecture

- `apps/web`: Next.js App Router (frontend and lightweight server routes)
- PostgreSQL: local Docker database by default; Supabase Free is an optional hosted alternative
- Prisma: database access and migrations
- AI: Ollama local inference; deterministic template-based fallback
- Background work: PostgreSQL job table + local worker; no Redis dependency initially
- UI: Tailwind CSS, shadcn/ui, React Flow, Recharts, and Framer Motion
- YouTube: official YouTube Data API, with server-side key handling

See [docs/FREE_TIER_DEPLOYMENT.md](docs/FREE_TIER_DEPLOYMENT.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

## Cost and provider rules

1. Never add a paid-only dependency to the default path.
2. Do not call a paid AI endpoint as an automatic fallback.
3. Add configurable usage limits and clear quota/error messages.
4. Keep provider adapters replaceable, but only enable a provider when its free tier is verified and the user explicitly configures it.
5. Treat free-tier limits as variable, not a permanent guarantee.
6. Embed YouTube videos; do not download or redistribute video/audio.

## Run locally

Requirements: Node.js 20.9+ and npm.

```bash
git clone https://github.com/srujangithubit/Structured_learning.git
cd Structured_learning
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. The dashboard runs in demo mode without API keys. To import public playlist metadata, add a YouTube Data API key to `.env.local` as `YOUTUBE_API_KEY=...` and restart the dev server.

Available checks:

```bash
npm run typecheck
npm run lint
npm run build
```

The current implementation stores demo lesson progress in browser localStorage. Playlist import retrieves playlist/video metadata only. YouTube Data API does not provide unrestricted transcript access; add only creator-authorized or user-provided transcript material for transcript-grounded analysis.

## License

To be decided before public distribution.
