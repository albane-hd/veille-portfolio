"""Génère veille-hors-ligne.html : un fichier unique, lisible sans internet ni serveur."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
data = {
    "portfolio": json.loads((ROOT / "data/portfolio.json").read_text(encoding="utf-8")),
    "articles": json.loads((ROOT / "data/articles.json").read_text(encoding="utf-8")),
    "meta": json.loads((ROOT / "data/meta.json").read_text(encoding="utf-8")),
}
page = (ROOT / "index.html").read_text(encoding="utf-8")
css = (ROOT / "assets/style.css").read_text(encoding="utf-8")
js = (ROOT / "assets/app.js").read_text(encoding="utf-8")
payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
page = page.replace('<link rel="stylesheet" href="assets/style.css">', "<style>" + css + "</style>")
page = page.replace("<!--DATA-->", "<script>window.__VEILLE_DATA__=" + payload + ";</script>")
page = page.replace('<script src="assets/app.js"></script>', "<script>" + js.replace("</", "<\\/") + "</script>")
(ROOT / "veille-hors-ligne.html").write_text(page, encoding="utf-8")
print("veille-hors-ligne.html généré")
