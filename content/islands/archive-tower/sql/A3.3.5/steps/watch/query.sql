CREATE VIEW big_harvest AS
SELECT crop, bushels
FROM harvest
WHERE bushels > 30;
SELECT * FROM big_harvest;
