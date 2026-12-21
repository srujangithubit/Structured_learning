# Initial Data Model

This is the logical model for the first database migration. Add UUID primary keys, created/updated timestamps, and indexes consistently. Every user-owned record must be protected by ownership checks (and preferably database row-level security).

## Entities

### Identity and preferences
- **User**: id, email, display_name
- **UserPreference**: user_id (unique), timezone, daily_minutes, study_days, experience_level, goal, learning_style

### Source content
- **Playlist**: id, user_id, youtube_playlist_id, title, channel_title, description, item_count, status, imported_at
- **PlaylistVideo**: id, playlist_id, youtube_video_id, position, title, description, duration_seconds, channel_title, thumbnail_url, published_at
- **TranscriptAsset**: id, video_id, provenance (creator_authorized | user_upload), permission_status, language, text_location, checksum, status
- **TranscriptChunk**: id, transcript_asset_id, ordinal, text, start_seconds, end_seconds, embedding

Transcript text must only enter this pipeline when the source and use are authorized. Keep large transcript bodies in controlled storage where appropriate; preserve provenance and deletion workflows.

### Generated curriculum
- **Course**: id, user_id, playlist_id, title, goal, status, generation_version
- **LearningPhase**: id, course_id, ordinal, title, description
- **LearningModule**: id, phase_id, ordinal, title, description, estimated_minutes
- **Concept**: id, course_id, canonical_key, title, explanation, difficulty, confidence
- **ConceptEvidence**: id, concept_id, video_id, chunk_id nullable, start_seconds nullable, evidence_summary
- **ConceptDependency**: id, course_id, prerequisite_concept_id, dependent_concept_id, confidence, status

Use a unique constraint on a dependency pair and prevent self-edges. Validate graph acyclicity in the domain service before accepting a generated graph. A concept can be referenced by multiple modules, so add a join entity if the curriculum needs many-to-many mapping.

### Planning and learning activity
- **Checkpoint**: id, course_id, local_date, ordinal, title, objective, estimated_minutes, status
- **CheckpointActivity**: id, checkpoint_id, ordinal, kind (watch | read | practice | quiz | reflect | review), title, instructions, video_id nullable, concept_id nullable, estimated_minutes, required
- **LearningSession**: id, user_id, course_id, started_at, ended_at, activity_id nullable, source
- **ActivityCompletion**: id, user_id, activity_id, completed_at, actual_minutes, confidence nullable
- **Assessment**: id, course_id, concept_id nullable, kind, difficulty, generated_version
- **AssessmentAttempt**: id, assessment_id, user_id, score, max_score, answers_json, attempted_at

### Adaptation and auditability
- **RoadmapRevision**: id, course_id, revision, reason, created_at, planner_version, inputs_json
- **ScheduleSnapshot**: id, roadmap_revision_id, checkpoint_id, scheduled_date, estimated_minutes
- **AIConversation / AIMessage**: user-owned conversation and messages with source references and model metadata.

## Key constraints and indexes
- Unique playlist import per user and YouTube playlist ID (or explicitly model multiple imports).
- Unique video per playlist and stable position ordering.
- Unique concept canonical_key per course.
- Dependency edges must stay within the same course.
- Checkpoint dates should be unique per course where the product expects one checkpoint/day.
- Index all foreign keys, user_id + created_at access paths, playlist_id + position, course_id + ordinal, and scheduled_date.
- Use transactions when publishing a generated curriculum and its first schedule.
- Store durations as integer seconds/minutes, timestamps in UTC, and learner calendar dates with the user's IANA timezone.

## Progress semantics
Watching a video is not equivalent to mastering a concept. Keep activity completion, assessment evidence, and learner confidence as separate signals. Derived mastery is a versioned estimate, not a permanent fact.
