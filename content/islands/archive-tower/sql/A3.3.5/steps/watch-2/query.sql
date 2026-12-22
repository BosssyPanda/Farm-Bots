CREATE VIEW late_harvest AS
SELECT patch_id, crop, bushels
FROM harvest
WHERE day > 15;
SELECT crop, bushels
FROM late_harvest
WHERE bushels > 20
ORDER BY bushels DESC
