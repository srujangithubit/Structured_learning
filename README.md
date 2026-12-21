# LearnOS — Adaptive YouTube Learning

Turn a YouTube playlist into a structured, personalized learning journey.

## Product direction

LearnOS analyzes a playlist's metadata and available, authorized transcripts to create:
- A concept-oriented curriculum and prerequisite graph
- A personalized roadmap based on goals, experience, and available study time
- Daily checkpoints with video, practice, revision, and assessment activities
- An adaptive timeline recalculated from real completion and assessment signals

## MVP scope

1. Validate and import public YouTube playlist metadata through the official YouTube Data API.
2. Track transcript availability; accept creator-authorized or user-provided transcript content.
3. Analyze content into validated, source-linked concepts and learning objectives.
4. Generate a prerequisite-aware roadmap and daily schedule.
5. Track progress and adjust future estimates using transparent, explainable heuristics.

The app embeds YouTube videos. It does not download or redistribute video/audio. Transcript acquisition and storage must respect creator permissions and YouTube policies.

## Architecture

The initial implementation is a modular monolith:
- `apps/web`: Next.js App Router frontend
- `apps/api`: NestJS API (introduced when backend complexity warrants it)
- `apps/worker`: asynchronous playlist and AI processing
- `packages/shared`: shared domain contracts and validation
- PostgreSQL for durable relational data; pgvector for semantic retrieval
- Redis/BullMQ for retryable background jobs

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

## Getting started

The repository is being initialized. The first implementation slice establishes the product specification and frontend foundation. See the setup instructions added with the application scaffold.

## License

To be decided before public distribution.
