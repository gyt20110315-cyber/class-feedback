-- V2.5, additive and safe to rerun after 002.
CREATE TABLE IF NOT EXISTS lesson_publications (
 id TEXT PRIMARY KEY,
 course_id INTEGER NOT NULL REFERENCES lesson_courses(id),
 title TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (datetime('now')),
 created_by INTEGER NOT NULL REFERENCES teachers(id)
);
CREATE TABLE IF NOT EXISTS lesson_publication_members (
 lesson_id TEXT PRIMARY KEY REFERENCES lessons(id),
 publication_id TEXT NOT NULL REFERENCES lesson_publications(id),
 baseline_id TEXT UNIQUE REFERENCES lessons(id),
 CHECK(baseline_id IS NULL OR baseline_id<>lesson_id)
);
CREATE INDEX IF NOT EXISTS lesson_publication_members_batch ON lesson_publication_members(publication_id);
CREATE TABLE IF NOT EXISTS lesson_teacher_updates (
 lesson_id TEXT PRIMARY KEY REFERENCES lessons(id),
 status TEXT NOT NULL CHECK(status IN ('received','planned','completed')),
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 1000),
 updated_at TEXT NOT NULL DEFAULT (datetime('now')),
 updated_by INTEGER NOT NULL REFERENCES teachers(id)
);
