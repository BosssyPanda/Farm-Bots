CREATE TABLE helper (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE shift (
  id INTEGER PRIMARY KEY,
  helper_id INTEGER REFERENCES helper(id),
  patch_id INTEGER REFERENCES patch(id),
  day INTEGER
);
INSERT INTO helper (name) VALUES ('Pip');
INSERT INTO shift (helper_id, patch_id, day) VALUES (1, 2, 14);
