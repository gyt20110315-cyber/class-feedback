-- Additive V3.1 migration, run after 001–003. Historical transitions are not fabricated.
CREATE TABLE IF NOT EXISTS feedback_status_events (
 id INTEGER PRIMARY KEY,
 feedback_id INTEGER NOT NULL REFERENCES feedback(id),
 old_status TEXT NOT NULL,
 new_status TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS feedback_status_events_feedback ON feedback_status_events(feedback_id,id);
CREATE TRIGGER IF NOT EXISTS feedback_status_v31 AFTER UPDATE OF status ON feedback
WHEN OLD.status <> NEW.status
BEGIN
 INSERT INTO feedback_status_events(feedback_id,old_status,new_status) VALUES(NEW.id,OLD.status,NEW.status);
END;
CREATE TABLE IF NOT EXISTS teacher_reply_templates (
 id INTEGER PRIMARY KEY,
 teacher_id INTEGER NOT NULL REFERENCES teachers(id),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 80),
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
 updated_at TEXT NOT NULL DEFAULT (datetime('now')),
 UNIQUE(teacher_id,title)
);
CREATE INDEX IF NOT EXISTS feedback_v31_filter ON feedback(teacher_id,status,category,created_at);
