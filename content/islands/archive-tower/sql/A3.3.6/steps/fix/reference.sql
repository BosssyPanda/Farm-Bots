BEGIN;
UPDATE barn SET bushels = bushels - 20 WHERE id = 1;
UPDATE barn SET bushels = bushels + 20 WHERE id = 3;
COMMIT;
