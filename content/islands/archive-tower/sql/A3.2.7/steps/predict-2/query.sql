UPDATE patch SET name = 'Bridge End' WHERE id = 5;
SELECT patch.name
FROM harvest
JOIN patch ON harvest.patch_id = patch.id
WHERE harvest.id = 5;
