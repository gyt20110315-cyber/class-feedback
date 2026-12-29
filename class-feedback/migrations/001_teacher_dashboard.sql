-- 对已存在的旧 feedback 表执行一次。请先备份；不要重复运行 ALTER。
CREATE TABLE IF NOT EXISTS teachers (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 username TEXT NOT NULL UNIQUE COLLATE NOCASE,
 display_name TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('admin','teacher')),
 password_salt TEXT NOT NULL,
 password_hash TEXT NOT NULL,
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
ALTER TABLE feedback ADD COLUMN teacher_id INTEGER REFERENCES teachers(id);
ALTER TABLE feedback ADD COLUMN status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','completed'));
ALTER TABLE feedback ADD COLUMN updated_at TEXT;
ALTER TABLE feedback ADD COLUMN tracking_hash TEXT;
CREATE UNIQUE INDEX feedback_tracking_idx ON feedback(tracking_hash);
CREATE INDEX feedback_teacher_idx ON feedback(teacher_id,id DESC);
CREATE INDEX feedback_status_idx ON feedback(status,id DESC);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, teacher_id INTEGER NOT NULL REFERENCES teachers(id),
 expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_teacher_idx ON sessions(teacher_id);
CREATE TABLE IF NOT EXISTS login_attempts (
 key TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS feedback_notes (
 id INTEGER PRIMARY KEY AUTOINCREMENT, feedback_id INTEGER NOT NULL REFERENCES feedback(id),
 author_id INTEGER NOT NULL REFERENCES teachers(id), body TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS feedback_replies (
 id INTEGER PRIMARY KEY AUTOINCREMENT, feedback_id INTEGER NOT NULL REFERENCES feedback(id),
 author_id INTEGER NOT NULL REFERENCES teachers(id), body TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX notes_feedback_idx ON feedback_notes(feedback_id,id);
CREATE INDEX replies_feedback_idx ON feedback_replies(feedback_id,id);
