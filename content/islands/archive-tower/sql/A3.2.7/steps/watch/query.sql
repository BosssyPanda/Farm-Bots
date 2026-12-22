SELECT patch.name, harvest.crop, harvest.bushels
FROM harvest
JOIN patch ON harvest.patch_id = patch.id
