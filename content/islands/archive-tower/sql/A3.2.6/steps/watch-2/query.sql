CREATE TABLE acres_info (patch TEXT PRIMARY KEY, acres INTEGER);
INSERT INTO acres_info (patch, acres) VALUES ('Low Meadow', 6);
INSERT INTO acres_info (patch, acres) VALUES ('Creek Bend', 8);
INSERT INTO acres_info (patch, acres) VALUES ('Hill Top', 15);
ALTER TABLE farm_book DROP COLUMN patch_acres;
SELECT farm_book.id, farm_book.patch, acres_info.acres
FROM farm_book
JOIN acres_info ON farm_book.patch = acres_info.patch
WHERE farm_book.bushels > 20
