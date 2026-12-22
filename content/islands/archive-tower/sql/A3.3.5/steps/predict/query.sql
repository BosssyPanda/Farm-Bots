CREATE VIEW big_harvest AS
SELECT crop, bushels
FROM harvest
WHERE bushels > 30;
UPDATE harvest SET bushels = bushels + 30 WHERE crop = 'Wheat';
SELECT * FROM big_harvest;
