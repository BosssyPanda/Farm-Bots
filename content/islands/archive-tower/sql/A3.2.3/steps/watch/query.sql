CREATE TABLE crop (
  id INTEGER PRIMARY KEY,
  name VARCHAR(20),
  price DECIMAL(6,2),
  ripe BOOLEAN,
  planted DATE
);
INSERT INTO crop (name, price, ripe, planted)
VALUES ('Corn', 2.75, 1, '2026-05-01')
