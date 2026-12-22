CREATE TABLE crop_info (crop TEXT ________ KEY, price INTEGER);
INSERT INTO crop_info
SELECT DISTINCT crop, crop_price FROM farm_book;
ALTER TABLE farm_book ________ COLUMN crop_price;
