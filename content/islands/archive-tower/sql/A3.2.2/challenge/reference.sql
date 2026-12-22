SELECT patch.name, helper.name
FROM shift
JOIN patch ON shift.patch_id = patch.id
JOIN helper ON shift.helper_id = helper.id
