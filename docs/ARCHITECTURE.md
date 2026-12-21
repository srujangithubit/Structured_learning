# LearnOS Architecture

## System overview

```text
Browser (Next.js)
  | HTTPS / authenticated requests
  v
Application API
  |-- playlist catalog adapter --> YouTube Data API v3
  |-- curriculum domain service
  |-- schedule and progress domain services
  |-- AI provider adapter
  |-- persistence (PostgreSQL + pgvector)
  |
  +--> Redis/BullMQ workers
          |-- playlist pagination
          |-- transcript availability / authorized transcript ingestion
          |-- transcript normalization and chunking
          |-- concept extraction and deduplication
          |-- prerequisite graph validation
          |-- roadmap and checkpoint generation
          +-- completion event -> UI progress updates
```

Begin as a modular monolith. Split workers from the web/API process for long-running work; do not introduce microservices until deployment or team boundaries justify them.

## Trust boundaries and policy

- YouTube metadata is retrieved through the official YouTube Data API. Handle pagination and quota errors.
- Embed videos using YouTube's supported player. Do not download or redistribute audiovisual content.
- YouTube Data API does not provide unrestricted transcript access for arbitrary public videos. Support creator-authorized transcript ingestion and user-provided transcript files; clearly mark unavailable transcript coverage.
- Keep API keys server-side. Use least-privilege secrets and rate limits.
- Store source references (video ID, title, URL, transcript provenance, timestamp ranges) with generated concepts so AI output can be audited.
- Treat generated curricula as suggestions. Let learners inspect and edit prerequisites and schedules.

## Core domain flow

1. PlaylistImport: validate playlist URL/ID and fetch playlist items in pages.
2. VideoCatalog: hydrate metadata in batches; persist order and duration.
3. ContentIngestion: attach only authorized/user-supplied transcript material; preserve provenance.
4. ContentAnalysis: normalize, chunk, extract candidate concepts/outcomes, and link evidence.
5. CurriculumBuilder: merge duplicates and build a directed prerequisite graph. Reject cycles; flag low-confidence edges for review.
6. Planner: distribute activities into study days under availability constraints.
7. ProgressTracker: record sessions, activity completion, quiz attempts, and self-assessed confidence.
8. Adaptation: estimate remaining work and reschedule incomplete activities without rewriting completed history.

## Adaptation model (initial heuristic)

For a task, estimate effort as video minutes + note/practice/revision estimates. Calibrate estimates from the learner's actual session duration. Use several signals rather than treating video playback as mastery:
- completion evidence
- assessment accuracy
- retention/review results
- learner confidence
- available study minutes

Expose why the timeline changed. Avoid claims that a quiz score is a definitive measure of mastery.

## Data model (logical)

- User, UserPreference
- Playlist, PlaylistVideo, TranscriptAsset (with provenance and permission state)
- Course, LearningPhase, LearningModule
- Concept, ConceptEvidence, ConceptDependency
- Checkpoint, CheckpointActivity
- LearningSession, ActivityCompletion, Assessment, AssessmentAttempt
- RoadmapRevision, ScheduleSnapshot, AIConversation

Use relational constraints for ownership and relationships. JSONB is appropriate for provider-specific metadata and versioned model outputs, not as a replacement for core relational entities.

## Reliability

- Jobs are idempotent and keyed by playlist/import + processing stage.
- Persist job state and progress; retry transient rate limits with exponential backoff and jitter.
- Dead-letter repeated failures; allow users to resume.
- Validate all LLM output against schemas before persisting.
- Store prompt/model/version metadata for reproducibility.
- Apply per-user quotas and abuse protection to expensive AI endpoints.

## API boundaries

Initial resource groups:
- `POST /playlists/import`, `GET /playlists/:id`, `GET /playlists/:id/videos`
- `POST /courses/generate`, `GET /courses/:id/roadmap`
- `GET /checkpoints/today`, `POST /activities/:id/completions`
- `GET /analytics/overview`, `GET /analytics/timeline`
- `POST /tutor/conversations/:id/messages`

Use typed request/response schemas, ownership checks, pagination, and consistent error envelopes.
