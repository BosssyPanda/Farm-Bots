CREATE TABLE visit (id INTEGER PRIMARY KEY, day INTEGER,
  source INTEGER REFERENCES harvest(id));
SELECT *
FROM pragma_foreign_key_list('visit')
