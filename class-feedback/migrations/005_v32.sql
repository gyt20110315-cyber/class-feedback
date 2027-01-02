-- V3.2 additive, idempotent. Run after 001–004, before deploying code.
-- Keep administrator-only recipients private even when accounts change roles.
CREATE TABLE IF NOT EXISTS admin_private_feedback (
 feedback_id INTEGER PRIMARY KEY REFERENCES feedback(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS echo_v32_migrations (key TEXT PRIMARY KEY);
INSERT OR IGNORE INTO admin_private_feedback(feedback_id)
 SELECT f.id FROM feedback f JOIN teachers t ON t.id=f.teacher_id WHERE t.role='admin' AND NOT EXISTS(SELECT 1 FROM echo_v32_migrations WHERE key='private-backfill');
INSERT OR IGNORE INTO echo_v32_migrations VALUES('private-backfill');
CREATE TRIGGER IF NOT EXISTS echo_private_on_insert AFTER INSERT ON feedback
WHEN EXISTS(SELECT 1 FROM teachers WHERE id=NEW.teacher_id AND role='admin')
BEGIN INSERT OR IGNORE INTO admin_private_feedback VALUES(NEW.id); END;
CREATE TRIGGER IF NOT EXISTS echo_private_on_assign AFTER UPDATE OF teacher_id ON feedback
WHEN EXISTS(SELECT 1 FROM teachers WHERE id=NEW.teacher_id AND role='admin')
BEGIN INSERT OR IGNORE INTO admin_private_feedback VALUES(NEW.id); END;
-- Prevent the final active admin from losing access, even under concurrent changes.
CREATE TRIGGER IF NOT EXISTS echo_last_admin BEFORE UPDATE OF role,active ON teachers
WHEN OLD.role='admin' AND OLD.active=1 AND (NEW.role<>'admin' OR NEW.active<>1)
 AND NOT EXISTS(SELECT 1 FROM teachers WHERE id<>OLD.id AND role='admin' AND active=1)
BEGIN SELECT RAISE(ABORT,'last_active_admin'); END;
CREATE TRIGGER IF NOT EXISTS echo_last_admin_delete BEFORE DELETE ON teachers
WHEN OLD.role='admin' AND OLD.active=1 AND NOT EXISTS(SELECT 1 FROM teachers WHERE id<>OLD.id AND role='admin' AND active=1)
BEGIN SELECT RAISE(ABORT,'last_active_admin'); END;
CREATE TRIGGER IF NOT EXISTS echo_revoke_sessions AFTER UPDATE OF role,active,password_hash,password_salt ON teachers
WHEN OLD.role<>NEW.role OR OLD.active<>NEW.active OR OLD.password_hash<>NEW.password_hash OR OLD.password_salt<>NEW.password_salt
BEGIN DELETE FROM sessions WHERE teacher_id=NEW.id; END;
CREATE TABLE IF NOT EXISTS echo_account_audit (
 id INTEGER PRIMARY KEY, actor_id INTEGER NOT NULL REFERENCES teachers(id),
 target_id INTEGER NOT NULL REFERENCES teachers(id), action TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS echo_account_audit_time ON echo_account_audit(created_at DESC);
CREATE TABLE IF NOT EXISTS echo_presence (
 session_hash TEXT PRIMARY KEY, last_seen INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS echo_presence_time ON echo_presence(last_seen);
CREATE TABLE IF NOT EXISTS echo_visits (
 id INTEGER PRIMARY KEY, event_hash TEXT NOT NULL UNIQUE, occurred_at INTEGER NOT NULL,
 page TEXT NOT NULL, device TEXT NOT NULL, browser TEXT NOT NULL, country TEXT NOT NULL,
 load_ms INTEGER
);
CREATE INDEX IF NOT EXISTS echo_visits_time ON echo_visits(occurred_at DESC);
CREATE TABLE IF NOT EXISTS echo_monitor_cache (
 key TEXT PRIMARY KEY, updated_at INTEGER NOT NULL, payload TEXT NOT NULL
);
