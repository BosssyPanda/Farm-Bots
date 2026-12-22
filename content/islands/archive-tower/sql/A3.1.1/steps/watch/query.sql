ALTER TABLE patch ADD COLUMN soil TEXT;
UPDATE patch SET soil = 'Clay'
WHERE id = 2
