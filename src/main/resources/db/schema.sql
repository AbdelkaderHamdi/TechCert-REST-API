-- Candidates are identified by id only. No login in the MVP.
CREATE TABLE IF NOT EXISTS candidates (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name   TEXT    NOT NULL,
    created_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
);

-- Exam identity. Content lives in exam_versions.
CREATE TABLE IF NOT EXISTS exams (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
);

-- Every modification of an exam creates a new version.
CREATE TABLE IF NOT EXISTS exam_versions (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id           INTEGER NOT NULL REFERENCES exams(id),
    version_number    INTEGER NOT NULL CHECK (version_number >= 1),
    name              TEXT    NOT NULL,
    specialty         TEXT    NOT NULL,
    duration_minutes  INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes > 0),
    passing_score     INTEGER NOT NULL DEFAULT 80 CHECK (passing_score BETWEEN 0 AND 100),
    created_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
    UNIQUE (exam_id, version_number)
);

CREATE TABLE IF NOT EXISTS questions (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_version_id  INTEGER NOT NULL REFERENCES exam_versions(id),
    position         INTEGER NOT NULL CHECK (position >= 1),
    text             TEXT    NOT NULL,
    points           INTEGER NOT NULL DEFAULT 1 CHECK (points > 0),
    UNIQUE (exam_version_id, position)
);

-- is_correct is the answer key. It must never leave the server.
CREATE TABLE IF NOT EXISTS options (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id  INTEGER NOT NULL REFERENCES questions(id),
    position     INTEGER NOT NULL CHECK (position >= 1),
    text         TEXT    NOT NULL,
    is_correct   INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
    UNIQUE (question_id, position)
);

CREATE TABLE IF NOT EXISTS attempts (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    candidate_id      INTEGER NOT NULL REFERENCES candidates(id),
    exam_id           INTEGER NOT NULL REFERENCES exams(id),
    exam_version_id   INTEGER NOT NULL REFERENCES exam_versions(id),
    status            TEXT    NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS', 'SUBMITTED')),
    started_at        INTEGER NOT NULL,
    expires_at        INTEGER NOT NULL,
    submitted_at      INTEGER,
    submission_type   TEXT CHECK (submission_type IN ('MANUAL', 'AUTO')),
    earned_points     INTEGER,
    total_points      INTEGER,
    score_percent     REAL,
    passed            INTEGER CHECK (passed IN (0, 1)),
    correct_count     INTEGER,
    wrong_count       INTEGER,
    unanswered_count  INTEGER,
    feedback          TEXT,
    CHECK (expires_at > started_at),
    UNIQUE (candidate_id, exam_id)
);

-- At most one active attempt per candidate across all exams.
CREATE UNIQUE INDEX IF NOT EXISTS ux_attempts_one_active
    ON attempts (candidate_id) WHERE status = 'IN_PROGRESS';

-- Speeds up the expiry check (only active attempts are indexed).
CREATE INDEX IF NOT EXISTS ix_attempts_active_expiry
    ON attempts (expires_at) WHERE status = 'IN_PROGRESS';

CREATE TABLE IF NOT EXISTS answers (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    attempt_id   INTEGER NOT NULL REFERENCES attempts(id),
    question_id  INTEGER NOT NULL REFERENCES questions(id),
    option_id    INTEGER NOT NULL REFERENCES options(id),
    answered_at  INTEGER NOT NULL,
    UNIQUE (attempt_id, question_id)
);