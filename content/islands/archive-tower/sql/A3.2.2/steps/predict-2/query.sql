SELECT helper.name
FROM shift
JOIN helper ON shift.helper_id = helper.id
WHERE shift.id = 4
