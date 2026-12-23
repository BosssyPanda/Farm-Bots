SELECT crop, ________(bushels)
FROM harvest
GROUP BY crop
________ SUM(bushels) > 35
