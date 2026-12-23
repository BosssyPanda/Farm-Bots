SELECT patch.name, harvest.bushels
FROM harvest
________ patch ON harvest.patch_id = patch.________
WHERE harvest.bushels > 20
ORDER BY harvest.bushels ASC
