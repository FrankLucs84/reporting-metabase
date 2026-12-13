USE PortfolioLab;
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @prima bit = CASE WHEN COL_LENGTH('portfolio.caso_analisi','mostra_dashboard') IS NULL THEN 1 ELSE 0 END;
CREATE TABLE #migrazione (prima bit);
INSERT #migrazione VALUES (@prima);
IF COL_LENGTH('portfolio.caso_analisi','mostra_dashboard') IS NULL
BEGIN
    ALTER TABLE portfolio.caso_analisi ADD
        mostra_dashboard bit NOT NULL CONSTRAINT DF_caso_dashboard DEFAULT 1,
        categoria nvarchar(50) NULL,
        anteprima nvarchar(100) NULL,
        etichette nvarchar(250) NULL,
        testo_link nvarchar(100) NULL,
        ordine int NULL;
END;
GO
IF EXISTS (SELECT 1 FROM #migrazione WHERE prima=1)
BEGIN
IF NOT EXISTS (SELECT 1 FROM portfolio.caso_analisi WHERE titolo=N'Apple e Amazon a confronto con QQQ')
    INSERT portfolio.caso_analisi
        (titolo,dataset,strumenti,data_pubblicazione,link_url,descrizione,pubblicabile,
         categoria,anteprima,etichette,testo_link,ordine)
    VALUES (N'Apple e Amazon a confronto con QQQ',N'Apple, Amazon, QQQ',N'Python','20261213',
            N'https://github.com/FrankLucs84/Finance/tree/main/Information%20Ratio%20(IR)',N'Quanto si discosta il rendimento di Apple e Amazon da quello dell’ETF QQQ? Il report confronta i rendimenti cumulati e misura la variabilità dello scarto con il tracking error.',1,
            N'Finanza',N'finance.png',N'Python|Information Ratio|Drawdown',N'Metodo e codice Python',1);

UPDATE portfolio.caso_analisi
SET categoria=N'Vendite', anteprima=N'vendite.png', ordine=2,
    etichette=N'SQL Server|Metabase|Analisi ABC', testo_link=N'Consulta le query SQL',
    link_url=N'https://github.com/FrankLucs84/reporting-metabase/tree/main/report/sql/sqlserver', descrizione=N'Quali clienti generano l’80% delle vendite? La curva di Pareto e la classificazione ABC mostrano quanto il fatturato dipende dai principali clienti sui dati sintetici di Contoso.'
WHERE titolo=N'Vendite e Pareto clienti' AND categoria IS NULL AND anteprima IS NULL
  AND link_url=N'https://github.com/FrankLucs84/reporting-metabase';

UPDATE portfolio.caso_analisi SET mostra_dashboard=0
WHERE titolo=N'Portfolio professionale' AND mostra_dashboard=1 AND categoria IS NULL;
END;
DROP TABLE #migrazione;
GO
CREATE OR ALTER VIEW portfolio.v_report_dashboard AS
SELECT titolo, dataset, strumenti, data_pubblicazione, link_url, descrizione,
       categoria, anteprima, etichette, testo_link, ordine
FROM portfolio.caso_analisi
WHERE pubblicabile=1 AND mostra_dashboard=1;
GO
COMMIT;
GO
