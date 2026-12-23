CREATE TABLE driver (code INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE trip (
  id INTEGER PRIMARY KEY,
  driver_code INTEGER,
  ________ KEY (driver_code) ________ driver(code)
)
