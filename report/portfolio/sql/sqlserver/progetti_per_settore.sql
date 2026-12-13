SELECT settore, COUNT(*) AS progetti
FROM portfolio.v_progetto_kpi
WHERE pubblicabile = 1 AND {{approccio}} AND {{stato}} AND {{settore}}
GROUP BY settore
ORDER BY progetti DESC, settore
