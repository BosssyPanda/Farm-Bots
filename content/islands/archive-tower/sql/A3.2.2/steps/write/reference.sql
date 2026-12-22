SELECT helper.name, shift.day
FROM shift
JOIN helper ON shift.helper_id = helper.id
