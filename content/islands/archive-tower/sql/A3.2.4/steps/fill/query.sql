CREATE TABLE barn (id INTEGER ________ KEY, name TEXT);
CREATE TABLE tool (
  id INTEGER PRIMARY KEY,
  name TEXT,
  barn_id INTEGER ________ barn(id)
)
