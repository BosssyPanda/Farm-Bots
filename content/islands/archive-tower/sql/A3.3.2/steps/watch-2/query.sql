SELECT patch.name, harvest.crop
FROM patch
JOIN harvest ON patch.id = harvest.patch_id
WHERE harvest.bushels > 10
ORDER BY patch.name
