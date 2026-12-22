CREATE VIEW harvest_report AS
SELECT patch.name, harvest.crop, harvest.bushels
FROM harvest
JOIN patch ON harvest.patch_id = patch.id;
CREATE VIEW patch_total AS
SELECT name AS patch_name, SUM(bushels) AS total
FROM harvest_report
GROUP BY name;
