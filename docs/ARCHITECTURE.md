# LearnOS Architecture (Free-Tier-Only)

## Budget requirement

The default product path must work without paid services. Prefer local execution and free-tier hosted options. Free plans have changing quotas, sleep limits, and acceptable-use restrictions; check current provider terms before deployment. Never silently incur charges or fall back to a paid API.

## MVP system overview

```text
Browser
  |
  v
Next.js app (UI + server routes)
  |-- YouTube Data API adapter (metadata only)
  |-- Curriculum / planner / progress domain modules
  |-- AI adapter --> local Ollama OR deterministic demo provider
  |
  +--> PostgreSQL
          |-- users, playlists, videos, courses
          |-- concepts, dependencies, checkpoints
          |-- progress, assessments
          +-- jobs (durable job table)

Local worker process
  |-- claims pending PostgreSQL jobs
  |-- imports playlist pages
  |-- processes authorized/user-provided transcript files
  |-- runs content analysis and roadmap generation
  +-- persists status and results
```

Do not introduce Redis, BullMQ, Kubernetes, a separate NestJS service, or paid managed infrastructure in the first MVP. Add a queue broker only if measured load justifies it and a free deployment option can support it.

## Free-only stack

| Concern | Default | Free alternative / notes |
|---|---|---|
| Frontend + server routes | Next.js locally | Vercel Hobby for eligible personal/non-commercial use, subject to its current terms and limits |
| Database | PostgreSQL in Docker | Supabase Free; observe project pausing, storage, and compute limits |
| ORM | Prisma | Open-source |
| AI inference | Ollama locally | Deterministic demo mode; no paid fallback |
| Embeddings | Local embedding model via Ollama | Optional for MVP; keyword/TF-IDF retrieval can work initially |
| Queue | PostgreSQL jobs table + local worker | Avoid a hosted Redis dependency |
| UI | Tailwind, shadcn/ui, React Flow, Recharts, Framer Motion | Open-source packages |
| Source metadata | YouTube Data API | Standard quota; handle quota exhaustion |
| Authentication | Supabase Auth Free or local demo auth | Do not build production auth around insecure demo mode |
| Monitoring | Structured logs + basic free allowance | Avoid paid observability as a requirement |

## AI provider contract

Define an internal interface such as:
- `analyzePlaylist(input)`
- `extractConcepts(chunks)`
- `buildCurriculum(concepts, preferences)`
- `generateCheckpoint(concepts, availableMinutes)`
- `answerTutorQuestion(question, retrievedContext)`

Implement:
1. **OllamaProvider**: local HTTP inference; user installs/runs Ollama and downloads a compatible model.
2. **DemoProvider**: deterministic, clearly labeled sample output for development and demos.
3. Optional remote providers only behind explicit configuration, with a hard disabled-by-default flag and documented free quota. No automatic paid fallback.

For local development, Ollama can run on the developer machine. A publicly hosted web app cannot directly access a visitor's localhost Ollama instance. Remote AI on a free-hosted deployment therefore requires an explicitly configured free provider with available quota, or the app should show demo/AI-unavailable mode. Never expose a local Ollama port publicly without strong authentication and network controls.

## YouTube and transcript boundaries

- Use the official YouTube Data API for playlist/video metadata, with pagination and quota handling.
- Embed videos using the supported YouTube player.
- The Data API does not provide unrestricted transcript access for arbitrary public videos.
- Support creator-authorized transcript uploads and user-provided transcript files. Do not depend on unofficial scraping or paid transcript services.
- Persist provenance/permission status and allow removal. Clearly show transcript coverage in playlist analysis.

## Background jobs without paid infrastructure

Use a PostgreSQL `jobs` table:
- id, type, payload, status, attempts, available_at, locked_at, last_error, created_at, updated_at
- Worker claims jobs transactionally (e.g. `FOR UPDATE SKIP LOCKED` where supported).
- Jobs are idempotent and retry transient errors with capped exponential backoff.
- Store progress so a browser refresh does not lose processing status.
- In local development, run worker as a second process. If deploying to a serverless free tier, use bounded requests or supported scheduled invocations; do not assume a long-running worker can stay alive.

## Core domain flow

1. Validate playlist URL/ID.
2. Fetch playlist items in pages and hydrate video metadata.
3. Ingest only authorized/user-provided transcript material.
4. Normalize/chunk content and preserve source/timestamp evidence.
5. Extract candidate concepts and learning outcomes.
6. Deduplicate concepts and validate prerequisite graph (including cycle detection).
7. Generate an editable roadmap and daily schedule.
8. Record activity completion, sessions, assessment results, and confidence.
9. Re-estimate remaining work and reschedule incomplete activities without rewriting completed history.

## Adaptation model

Estimate effort from video duration plus notes, practice, assessment, and revision. Calibrate estimates using observed sessions. Use completion, quiz performance, retention checks, confidence, and available minutes. Explain every timeline adjustment. A quiz score is not definitive proof of mastery.

## Reliability and cost controls

- Per-user import and AI request limits.
- Cache playlist metadata within applicable YouTube policy requirements.
- Batch model calls and cap transcript/chunk sizes.
- Display estimated processing progress and quota exhaustion.
- Validate all AI output against schemas before saving.
- Record model/provider and prompt versions.
- No hidden paid fallbacks; no billing credentials required by default.

## Logical data model

User, UserPreference, Playlist, PlaylistVideo, TranscriptAsset, TranscriptChunk, Course, LearningPhase, LearningModule, Concept, ConceptEvidence, ConceptDependency, Checkpoint, CheckpointActivity, LearningSession, ActivityCompletion, Assessment, AssessmentAttempt, RoadmapRevision, ScheduleSnapshot, Job, AIConversation.

Use relational constraints for core entities and JSONB only for flexible/versioned metadata.
