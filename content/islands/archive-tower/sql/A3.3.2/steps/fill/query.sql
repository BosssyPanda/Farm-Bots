SELECT patch.name, harvest.bushels
FROM harvest
________ patch ON harvest.patch_id = patch.________
ORDER BY harvest.bushels DESC
