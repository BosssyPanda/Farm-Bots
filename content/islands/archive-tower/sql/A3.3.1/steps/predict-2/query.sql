ALTER TABLE harvest ADD COLUMN note TEXT;
UPDATE harvest SET bushels = bushels + 1 WHERE crop = 'Corn';
DELETE FROM harvest WHERE day > 25;
SELECT * FROM harvest
