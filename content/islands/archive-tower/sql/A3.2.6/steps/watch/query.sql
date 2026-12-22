CREATE TABLE patch_info (patch TEXT PRIMARY KEY, acres INTEGER);
INSERT INTO patch_info
SELECT DISTINCT patch, patch_acres FROM farm_book;
ALTER TABLE farm_book DROP COLUMN patch_acres;
