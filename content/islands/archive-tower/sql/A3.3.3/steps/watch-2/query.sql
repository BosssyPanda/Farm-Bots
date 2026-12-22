UPDATE harvest
SET day = day + 1
WHERE bushels > 50;
DELETE FROM harvest
WHERE crop = 'Leek'
