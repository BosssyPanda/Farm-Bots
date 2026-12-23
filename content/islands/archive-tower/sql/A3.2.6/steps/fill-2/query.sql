CREATE TABLE tool_log (id INTEGER PRIMARY KEY, tool TEXT, shed TEXT);
INSERT INTO tool_log (tool, shed)
VALUES ('Hoe', 'North'), ('Hoe', 'North'), ('Rake', 'East');
CREATE TABLE tool_info (tool TEXT PRIMARY KEY, shed TEXT);
INSERT INTO tool_info
SELECT ________ tool, shed FROM tool_log;
ALTER TABLE tool_log ________ COLUMN shed
