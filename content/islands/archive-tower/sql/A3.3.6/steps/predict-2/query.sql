BEGIN;
UPDATE barn SET bushels = bushels - 25 WHERE id = 3;
ROLLBACK;
BEGIN;
UPDATE barn SET bushels = bushels + 10 WHERE id = 3;
COMMIT;
SELECT bushels FROM barn WHERE id = 3;
