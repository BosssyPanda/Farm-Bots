BEGIN;
UPDATE barn SET bushels = bushels - 30 WHERE id = 1;
UPDATE barn SET bushels = bushels + 30 WHERE id = 2;
COMMIT;
