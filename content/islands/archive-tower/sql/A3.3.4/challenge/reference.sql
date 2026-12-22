SELECT patch.name, COUNT(*), AVG(harvest.bushels)
FROM harvest
JOIN patch ON harvest.patch_id = patch.id
GROUP BY patch.name
ORDER BY AVG(harvest.bushels) DESC
