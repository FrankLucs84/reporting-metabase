"""Esporta PortfolioLab e, con --publish, pubblica il solo snapshot su main."""
import argparse
import json
import os
from pathlib import Path
import subprocess

import export_portfolio as export


def git(*args):
    return subprocess.check_output(["git", *args], cwd=export.ROOT, text=True).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--env-file", type=Path)
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    if args.env_file:
        os.environ["REPORTING_ENV"] = str(args.env_file.resolve(strict=True))
    path = "portfolio-site/data.json"
    if args.publish:
        if git("branch", "--show-current") != "main" or git("status", "--porcelain"):
            raise SystemExit("Pubblicazione sospesa. Serve main con cartella di lavoro pulita.")
        if git("ls-remote", "origin", "refs/heads/main").split()[0] != git("rev-parse", "HEAD"):
            raise SystemExit("Sincronizzare prima main con origin.")
    export.main()
    if not args.publish:
        return
    data = json.loads(export.OUTPUT.read_text(encoding="utf-8"))
    if data["contiene_esempi"] or not data["progetti"]:
        raise SystemExit("Pubblicazione sospesa per dati di esempio o progetti assenti.")
    if not git("diff", "--name-only", "--", path):
        print("Dati invariati.")
        return
    git("commit", "-m", "Aggiorna i dati pubblicabili di PortfolioLab", "--", path)
    git("push", "origin", "main")
    print("Push completato. Verificare la pubblicazione su GitHub Actions.")


if __name__ == "__main__":
    main()
