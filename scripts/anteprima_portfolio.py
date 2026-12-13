#!/usr/bin/env python3
"""Genera portfolio-site/anteprima.png (1200x627, formato consigliato per i link su LinkedIn)
fotografando portfolio-site/copertina.html, che si compone dai dati pubblicati.

Usato dal workflow di pubblicazione su GitHub Pages; in locale serve Playwright:
    pip install playwright && playwright install chromium
    python scripts/anteprima_portfolio.py
"""

import functools
import http.server
import json
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

SITE = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "portfolio-site").resolve()


def check_dashboard(browser, url):
    data = json.loads((SITE / "data.json").read_text(encoding="utf-8"))
    projects = data["progetti"]
    for width in (375, 1440):
        page = browser.new_page(viewport={"width": width, "height": 900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url, wait_until="networkidle")
        count = page.locator("#k-progetti")
        assert count.inner_text() == str(len(projects)), "Conteggio iniziale errato"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        page.fill("#f-cerca", "__nessun_progetto__")
        assert count.inner_text() == "0", "Ricerca non funzionante"
        page.click("#f-reset")
        assert count.inner_text() == str(len(projects)), "Reset non funzionante"
        assert not page.locator("#l-competenze").count()
        assert page.locator("#reports article, #l-casi article").count() == len(data["casi"])
        for case in data["casi"]:
            assert page.get_by_role("heading", name=case["titolo"], exact=True).count() == 1
        table = page.locator("#t-progetti")
        assert not table.is_visible()
        page.get_by_text("Mostra i progetti in tabella", exact=True).click()
        assert table.is_visible() and table.locator("tbody tr").count() == len(projects)
        assert not errors, errors
        page.close()


def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(SITE))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/copertina.html"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            check_dashboard(browser, url.replace("copertina.html", "index.html"))
            page = browser.new_page(viewport={"width": 1200, "height": 627}, color_scheme="light")
            page.goto(url, wait_until="networkidle")
            page.wait_for_selector("body[data-pronto='1']")
            page.screenshot(path=str(SITE / "anteprima.png"))
            browser.close()
    finally:
        server.shutdown()
    print(f"Anteprima creata: {SITE / 'anteprima.png'}")


if __name__ == "__main__":
    main()
