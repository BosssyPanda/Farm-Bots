CREATE VIEW corn_harvest AS
SELECT patch_id, bushels
FROM harvest
WHERE crop = /*<edit>*/'Wheat'/*</edit>*/
