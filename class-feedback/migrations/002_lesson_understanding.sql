-- Incremental migration: run after 001_teacher_dashboard.sql.
-- Does not alter or delete existing feedback/account data.
CREATE TABLE IF NOT EXISTS lesson_courses (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  teacher_id INTEGER REFERENCES teachers(id)
);
INSERT OR IGNORE INTO lesson_courses(id,code,title) VALUES(1,'AE','Advanced English');

CREATE TABLE IF NOT EXISTS lesson_groups (
  course_id INTEGER NOT NULL REFERENCES lesson_courses(id),
  group_code TEXT NOT NULL,
  enrollment INTEGER CHECK(enrollment IS NULL OR enrollment BETWEEN 1 AND 200),
  PRIMARY KEY(course_id,group_code)
);
INSERT OR IGNORE INTO lesson_groups(course_id,group_code) VALUES(1,'B'),(1,'C'),(1,'D');

CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  course_id INTEGER NOT NULL,
  group_code TEXT NOT NULL,
  title TEXT NOT NULL,
  enrollment INTEGER CHECK(enrollment IS NULL OR enrollment BETWEEN 1 AND 200),
  created_by INTEGER NOT NULL REFERENCES teachers(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  closed_at TEXT,
  FOREIGN KEY(course_id,group_code) REFERENCES lesson_groups(course_id,group_code)
);
CREATE UNIQUE INDEX IF NOT EXISTS lessons_one_open_group
 ON lessons(course_id,group_code) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS lessons_group_history ON lessons(course_id,group_code,created_at DESC);
CREATE TABLE IF NOT EXISTS lesson_points (
  lesson_id TEXT NOT NULL REFERENCES lessons(id),
  position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 12),
  body TEXT NOT NULL,
  PRIMARY KEY(lesson_id,position)
);
CREATE TABLE IF NOT EXISTS lesson_responses (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id),
  respondent_hash TEXT NOT NULL,
  turnstile_hash TEXT NOT NULL UNIQUE,
  comment TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(lesson_id,respondent_hash),
  UNIQUE(id,lesson_id)
);
CREATE TABLE IF NOT EXISTS lesson_ratings (
  response_id TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  rating INTEGER NOT NULL CHECK(rating IN (0,1,2)),
  PRIMARY KEY(response_id,position),
  FOREIGN KEY(response_id,lesson_id) REFERENCES lesson_responses(id,lesson_id),
  FOREIGN KEY(lesson_id,position) REFERENCES lesson_points(lesson_id,position)
);
CREATE INDEX IF NOT EXISTS lesson_ratings_summary ON lesson_ratings(lesson_id,position,rating);
