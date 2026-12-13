SELECT COUNT(CASE WHEN stato = N'In corso' THEN 1 END) AS attivi
FROM portfolio.v_progetto_kpi
WHERE pubblicabile = 1 AND {{approccio}} AND {{stato}} AND {{settore}}
