BEGIN;
UPDATE barn SET bushels = bushels - 30 WHERE id = 1;
ROLLBACK;
SELECT bushels FROM barn WHERE id = 1;
