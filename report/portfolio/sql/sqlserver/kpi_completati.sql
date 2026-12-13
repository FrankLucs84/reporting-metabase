SELECT COUNT(CASE WHEN v_progetto_kpi.stato = N'Completato' THEN 1 END) AS completati
FROM portfolio.v_progetto_kpi
WHERE v_progetto_kpi.pubblicabile = 1 AND {{approccio}} AND {{stato}} AND {{settore}}
