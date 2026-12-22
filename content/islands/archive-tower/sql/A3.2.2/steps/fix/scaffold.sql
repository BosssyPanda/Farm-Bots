SELECT helper.name, patch.name, shift.day
FROM shift
JOIN helper ON shift.helper_id = helper.id
JOIN patch ON shift.helper_id = patch.id
