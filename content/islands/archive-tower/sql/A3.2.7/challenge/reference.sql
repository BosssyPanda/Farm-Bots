UPDATE patch SET name = 'Pond Edge', acres = 12
WHERE id = 4;
UPDATE harvest SET patch_name = 'Pond Edge'
WHERE patch_id = 4;
INSERT INTO harvest (patch_id, patch_name, crop, bushels)
VALUES (4, 'Pond Edge', 'Corn', 30);
