CREATE VIEW pumpkin_days AS
SELECT day, bushels FROM harvest WHERE crop = 'Pumpkin';
DELETE FROM harvest WHERE day > 20;
SELECT * FROM pumpkin_days;
