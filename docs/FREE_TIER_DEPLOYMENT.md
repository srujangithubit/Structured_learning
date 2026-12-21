# Free-Tier-Only Development and Deployment

## Promise and limitations

LearnOS is designed so development and the MVP can run without paid services. Free hosted plans have quotas, sleep/pausing behavior, usage limits, and terms that can change. This guide does not promise unlimited free production hosting. Check the current provider terms before deploying, and configure spending/billing protections where available.

## Recommended zero-cost local setup

1. Install Node.js LTS and Git.
2. Install Docker Engine/Desktop and run PostgreSQL locally with Docker Compose.
3. Install Ollama locally if AI inference is desired; download a model that fits available RAM.
4. Configure a YouTube Data API key for playlist metadata import. Keep it server-side and restrict it in the provider console where possible.
5. Run the web application and a local worker as separate processes.
6. Use the built-in demo provider when Ollama or the YouTube API key is unavailable.

Local setup avoids hosted database, AI inference, and worker charges. It still uses the user's own machine, electricity, and internet connection.

## Optional free hosted prototype

| Component | Candidate | Caveat |
|---|---|---|
| Web app | Vercel Hobby | Intended for eligible personal/non-commercial projects; check current terms, limits, and acceptable use |
| PostgreSQL + Auth | Supabase Free | Free projects have quotas and may pause after inactivity; check current limits |
| AI | Local Ollama during development; optional free provider only if separately verified | A deployed app cannot access a visitor's local Ollama automatically |
| Background jobs | Short bounded tasks / database-backed queue | Serverless platforms may terminate long-running workers |
| Source control + CI | GitHub Free | Observe included Actions minutes/storage limits |

Do not deploy a long-running worker to a serverless function and assume it will remain alive. For the first hosted demo, use bounded import batches and persist job state in PostgreSQL. Resume processing on the next request or supported scheduled invocation.

## Environment variables

Start from `.env.example`. Keep secrets out of Git:
- `DATABASE_URL`: local PostgreSQL or Supabase connection string
- `YOUTUBE_API_KEY`: optional server-side key
- `OLLAMA_BASE_URL`: local endpoint, normally `http://127.0.0.1:11434`
- `AI_PROVIDER`: `demo` by default; `ollama` when configured

Do not add a remote paid provider key to the default configuration. Do not log secrets or transcript bodies.

## Cost guardrails

- Default to `AI_PROVIDER=demo` if no local model is configured.
- Make remote inference opt-in, with a provider allowlist and explicit free-tier quota settings.
- Never automatically fall back to a paid provider.
- Cap playlist imports, transcript size, chunk count, and AI calls per user.
- Show users when a quota is reached and provide a retry/reset explanation.
- Avoid paid monitoring, email, vector DB, Redis, or storage dependencies.
- Use PostgreSQL full-text search or local embeddings before adding a separate vector service.

## Transcript policy

Do not scrape transcripts from arbitrary videos or depend on a paid transcript API. Accept transcript text only where the user has permission to provide it or the creator has authorized its use. Track provenance and allow deletion. Playlist metadata-only mode must still produce a useful outline based on titles/descriptions, clearly marked as lower confidence.

## Release checklist

- [ ] Verify current free-tier limits and terms for every hosted provider.
- [ ] Confirm no paid provider is configured as a fallback.
- [ ] Confirm secrets are stored only in environment variables.
- [ ] Confirm API keys have appropriate restrictions.
- [ ] Confirm job processing is bounded and resumable.
- [ ] Confirm quota exhaustion produces a clear UI state.
- [ ] Confirm transcript provenance and deletion behavior.
- [ ] Confirm the app remains usable in demo mode without external credentials.
