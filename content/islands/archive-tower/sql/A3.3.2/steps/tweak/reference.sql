SELECT patch.name, harvest.bushels
FROM harvest
JOIN patch ON harvest.patch_id = patch.id
WHERE harvest.crop = /*<edit>*/'Carrot'/*</edit>*/
ORDER BY harvest.bushels DESC
