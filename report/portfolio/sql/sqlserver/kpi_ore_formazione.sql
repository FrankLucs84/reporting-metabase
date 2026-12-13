SELECT SUM(formazione.ore) AS ore_formazione
FROM portfolio.formazione
WHERE formazione.pubblicabile = 1
