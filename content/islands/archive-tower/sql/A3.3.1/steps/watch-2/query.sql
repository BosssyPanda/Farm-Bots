CREATE TABLE shed (id INTEGER PRIMARY KEY, name TEXT);
INSERT INTO shed (name) VALUES ('Old Shed');
INSERT INTO shed (name) VALUES ('Tool Shed');
UPDATE shed SET name = 'New Shed' WHERE id = 1;
SELECT * FROM shed
