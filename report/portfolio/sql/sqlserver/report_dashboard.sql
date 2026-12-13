SELECT categoria, titolo, dataset, strumenti, data_pubblicazione, link_url
FROM portfolio.v_report_dashboard
ORDER BY COALESCE(ordine, 2147483647), data_pubblicazione DESC, titolo
