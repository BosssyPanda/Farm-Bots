BEGIN;
UPDATE barn SET bushels = bushels - 10 WHERE id = 1;
UPDATE barn SET bushels = bushels + 10 WHERE id = 2;
COMMIT;
BEGIN;
UPDATE barn SET bushels = bushels - 30 WHERE id = 2;
UPDATE barn SET bushels = bushels + 30 WHERE id = 3;
/*<edit>*/ROLLBACK/*</edit>*/;
