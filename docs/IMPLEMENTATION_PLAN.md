# Implementation Plan

## Milestone 0 — repository and product foundation
- [x] Document product scope, architecture, and policy-sensitive boundaries
- [ ] Establish app workspace, linting, type checking, and CI
- [ ] Create design tokens and reusable application shell

## Milestone 1 — polished frontend prototype
- [ ] Landing page and playlist import flow
- [ ] Preference onboarding (goal, level, daily study minutes, learning style)
- [ ] Dashboard with current checkpoint and progress
- [ ] Interactive roadmap with prerequisite states
- [ ] Learning workspace with YouTube embed, notes, and tutor panel
- [ ] Responsive layouts and accessible keyboard interactions

## Milestone 2 — playlist catalog
- [ ] Server-side YouTube API adapter and key configuration
- [ ] URL/ID validation, pagination, metadata hydration
- [ ] Processing state and quota-aware retry behavior
- [ ] Transcript availability state and user-authorized transcript upload

## Milestone 3 — curriculum intelligence
- [ ] Transcript cleaning, chunking, source/timestamp provenance
- [ ] Structured LLM output contracts and schema validation
- [ ] Concept extraction, merge/deduplication, evidence links
- [ ] Prerequisite graph cycle detection and confidence scores
- [ ] Human-editable generated curriculum

## Milestone 4 — planner and progress
- [ ] Daily activity planner constrained by weekly availability
- [ ] Completion events and learning sessions
- [ ] Adaptive remaining-time estimate with explanations
- [ ] Rescheduling that preserves completed work
- [ ] Assessments and spaced review reminders

## Milestone 5 — production hardening
- [ ] Authentication, tenant isolation, and authorization tests
- [ ] Background worker, Redis queue, idempotency, retry/dead-letter
- [ ] Observability, audit events, cost controls, rate limits
- [ ] Accessibility, responsive, integration, and end-to-end tests
- [ ] Deployment and secret-management documentation

## Engineering principles
- Build a working vertical slice before expanding the feature set.
- Keep AI behind provider interfaces and validate every structured response.
- Keep playlist metadata, transcript text, and generated learning content provenance-aware.
- Do not imply that all public YouTube videos have retrievable transcripts.
- The timeline is an estimate and should explain the signals behind each revision.
