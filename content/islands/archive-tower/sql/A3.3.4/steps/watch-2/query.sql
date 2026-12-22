SELECT COUNT(*), SUM(acres), MAX(acres)
FROM patch
WHERE acres > 5
