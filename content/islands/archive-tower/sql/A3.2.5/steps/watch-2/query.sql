CREATE TABLE patch_crop (patch TEXT, crop TEXT);
INSERT INTO patch_crop (patch, crop) VALUES ('Hill Top', 'Wheat');
INSERT INTO patch_crop (patch, crop) VALUES ('Hill Top', 'Corn');
INSERT INTO patch_crop (patch, crop) VALUES ('Stone Gap', 'Corn');
INSERT INTO patch_crop (patch, crop) VALUES ('Creek Bend', 'Wheat');
INSERT INTO patch_crop (patch, crop) VALUES ('Creek Bend', 'Corn');
SELECT patch
FROM patch_crop
WHERE crop = 'Corn'
