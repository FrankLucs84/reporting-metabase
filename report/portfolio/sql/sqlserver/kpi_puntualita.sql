-- Quota di progetti completati entro la data di fine prevista.
-- Esclusi i progetti con date indicative (es. periodo del ruolo): restituisce vuoto se non ce ne sono.
SELECT AVG(CASE WHEN data_fine_effettiva <= data_fine_prevista THEN 1.0 ELSE 0.0 END) AS puntualita
FROM portfolio.v_progetto_kpi
WHERE pubblicabile = 1 AND stato = N'Completato' AND date_indicative = 0
  AND data_fine_effettiva IS NOT NULL AND data_fine_prevista IS NOT NULL
  AND {{approccio}} AND {{stato}} AND {{settore}}
