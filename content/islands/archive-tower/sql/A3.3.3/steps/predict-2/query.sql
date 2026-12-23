UPDATE harvest
SET bushels = bushels - 10
WHERE crop = 'Carrot';
SELECT bushels FROM harvest WHERE id = 5;
