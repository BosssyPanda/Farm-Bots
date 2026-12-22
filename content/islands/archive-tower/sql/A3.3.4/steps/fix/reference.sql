SELECT crop, SUM(bushels)
FROM harvest
GROUP BY crop
