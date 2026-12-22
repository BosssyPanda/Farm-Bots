CREATE ________ patch_totals ________
SELECT patch_id, SUM(bushels) AS total
FROM harvest
GROUP BY patch_id
