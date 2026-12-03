-- J6: Keep explanatory text with the protected answer key.
-- Keep source references on activities for editor attribution.
-- No RLS policy changes are needed.
-- Rollback: revert application code; keep these additive columns in place.

ALTER TABLE quiz.answer_keys
  ADD COLUMN IF NOT EXISTS explanation text;

ALTER TABLE quiz.activities
  ADD COLUMN IF NOT EXISTS source_ref text;
