-- Migration 006: board-wide settings.
--
-- A small key/value store for settings that belong to the board rather than
-- to one participant, such as the "Compose with AI" prompt template. A missing
-- row means "use the built-in default", so a reset is a delete.
CREATE TABLE board_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by INTEGER REFERENCES participants(id) ON DELETE SET NULL
);
