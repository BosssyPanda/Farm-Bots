CREATE TABLE crop_info (crop TEXT PRIMARY KEY, price INTEGER);
INSERT INTO crop_info
SELECT DISTINCT crop, /*<edit>*/patch_acres/*</edit>*/ FROM farm_book;
