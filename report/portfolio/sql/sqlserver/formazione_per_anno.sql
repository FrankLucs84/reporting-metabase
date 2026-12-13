SELECT YEAR(formazione.data_conseguimento) AS anno,
       SUM(formazione.ore)                  AS ore
FROM portfolio.formazione
WHERE formazione.pubblicabile = 1
GROUP BY YEAR(formazione.data_conseguimento)
ORDER BY anno
