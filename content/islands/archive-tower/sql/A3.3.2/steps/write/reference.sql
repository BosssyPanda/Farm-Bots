SELECT patch.name
FROM patch
JOIN harvest ON harvest.patch_id = patch.id
WHERE harvest.crop = 'Pumpkin'
GROUP BY patch.name
ORDER BY patch.name
