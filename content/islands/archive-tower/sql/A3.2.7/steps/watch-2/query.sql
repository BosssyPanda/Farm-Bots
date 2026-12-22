UPDATE patch SET name = 'Stone Gap' WHERE id = 5;
SELECT harvest.id, harvest.patch_name, patch.name
FROM harvest
JOIN patch ON harvest.patch_id = patch.id
WHERE harvest.crop = 'Carrot'
