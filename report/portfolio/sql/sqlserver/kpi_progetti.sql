SELECT COUNT(*) AS progetti
FROM portfolio.v_progetto_kpi
WHERE v_progetto_kpi.pubblicabile = 1 AND {{approccio}} AND {{stato}} AND {{settore}}
