CREATE TABLE crop_info (crop TEXT PRIMARY KEY, price INTEGER);
INSERT INTO crop_info
SELECT DISTINCT crop, /*<edit>*/crop_price/*</edit>*/ FROM farm_book;
