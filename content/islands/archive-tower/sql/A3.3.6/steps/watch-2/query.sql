BEGIN;
INSERT INTO barn (name, bushels) VALUES ('Dock Barn', 40);
DELETE FROM barn WHERE id = 1;
ROLLBACK;
SELECT id, name, bushels
FROM barn
