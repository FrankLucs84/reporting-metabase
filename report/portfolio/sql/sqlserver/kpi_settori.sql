SELECT COUNT(DISTINCT settore) AS settori
FROM portfolio.v_progetto_kpi
WHERE pubblicabile = 1 AND {{approccio}} AND {{stato}} AND {{settore}}
