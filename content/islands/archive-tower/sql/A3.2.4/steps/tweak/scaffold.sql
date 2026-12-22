CREATE TABLE barn (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE tool (id INTEGER PRIMARY KEY, name TEXT, barn_id INTEGER REFERENCES /*<edit>*/patch/*</edit>*/(id))
