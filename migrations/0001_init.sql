-- Questions are synced from questions/*.yaml by scripts/seed.ts; data holds the full question as JSON.
CREATE TABLE questions (
  id INTEGER PRIMARY KEY,
  domain TEXT NOT NULL,
  data TEXT NOT NULL
);

-- One row per user and question. A bookmark on an unanswered question is a row with attempts = 0.
-- last_at is unix ms; last_attempt is the client's attempt id, so a retried POST is not counted twice.
CREATE TABLE progress (
  email TEXT NOT NULL,
  question_id INTEGER NOT NULL,
  attempts INTEGER NOT NULL,
  corrects INTEGER NOT NULL,
  last_correct INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  streak INTEGER NOT NULL,
  bookmarked INTEGER NOT NULL DEFAULT 0,
  last_attempt INTEGER,
  PRIMARY KEY (email, question_id)
) WITHOUT ROWID;
