CREATE VIEW big_patch AS
SELECT name, acres
FROM patch
WHERE acres > 8
