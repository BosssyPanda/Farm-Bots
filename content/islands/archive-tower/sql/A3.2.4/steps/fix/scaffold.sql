CREATE TABLE barn (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE tool (id INTEGER PRIMARY KEY, name TEXT, barn_id INTEGER REFERENCES barn(id));
INSERT INTO tool (name, barn_id) VALUES ('Hoe', 1);
INSERT INTO barn (name) VALUES ('Red Barn')
