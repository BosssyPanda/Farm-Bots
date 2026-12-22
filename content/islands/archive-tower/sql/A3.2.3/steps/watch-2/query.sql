CREATE TABLE tractor (id INTEGER PRIMARY KEY, model VARCHAR(15),
  tank DECIMAL(4,1), working BOOLEAN, serviced DATE);
INSERT INTO tractor (model, tank, working, serviced)
VALUES ('Red Mule', 45.5, 1, '2026-02-10');
INSERT INTO tractor (model, tank, working, serviced)
VALUES ('Old Ox', 30.5, 0, '2026-01-25');
INSERT INTO tractor (model, tank, working, serviced)
VALUES ('Blue Jay', 38.0, 1, '2026-02-03');
SELECT * FROM tractor
ORDER BY serviced
