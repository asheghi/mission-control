-- Migration 005: planning fields and editable comments.
--
-- `due_date` is a calendar date (YYYY-MM-DD), not an instant: "due Friday"
-- means the same day for every reader regardless of timezone, so it is stored
-- without a time and compared as text (ISO dates sort lexically).
-- `estimate` is a relative size in points; null means "not estimated", which
-- is different from a deliberate 0.
ALTER TABLE items ADD COLUMN due_date TEXT
  CHECK(due_date IS NULL OR due_date GLOB '[0-9][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]');
ALTER TABLE items ADD COLUMN estimate INTEGER
  CHECK(estimate IS NULL OR (estimate BETWEEN 0 AND 999));

CREATE INDEX idx_items_due_date ON items(due_date, status) WHERE due_date IS NOT NULL;

-- Set when a comment body is edited after it was posted; null for an original.
ALTER TABLE comments ADD COLUMN edited_at TEXT;
