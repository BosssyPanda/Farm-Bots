CREATE TABLE crop_info (crop TEXT PRIMARY KEY, price INTEGER);
INSERT INTO crop_info
SELECT DISTINCT crop, crop_price FROM farm_book;
ALTER TABLE farm_book DROP COLUMN crop_price;
