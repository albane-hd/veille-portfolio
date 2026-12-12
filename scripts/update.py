"""Veille quotidienne du portefeuille, sans dépendance externe à installer.

Sources : Google News (RSS public) et flux RSS des sites officiels.
Enrichissement : API Mistral si la variable MISTRAL_API_KEY est définie,
sinon classification par mots-clés.
"""
import html
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
WINDOW_DAYS = int(os.environ.get("WINDOW_DAYS", "14"))
MAX_NEW_PER_COMPANY = 5
UA = "Mozilla/5.0 (compatible; VeillePortfolioBot/1.0)"
MISTRAL_KEY = os.environ.get("MISTRAL_API_KEY", "").strip()
MISTRAL_MODEL = os.environ.get("MISTRAL_MODEL", "mistral-small-latest")

CATEGORIES = [
    "Corporate", "Levée de fonds", "Acquisition", "Fusion", "IPO", "Recrutement dirigeant", "Nomination",
    "Business", "Nouveau client", "Nouveau partenariat", "Expansion internationale", "Contrat gagné",
    "Produit", "Lancement produit", "Nouvelle fonctionnalité", "Roadmap",
    "Innovation", "Technologie", "IA", "Data", "Quantique", "Cybersécurité", "Cloud", "Robotique", "Deeptech",
    "Impact", "ESG", "Climat", "Décarbonation", "Biodiversité", "Santé", "Industrie",
]
KEYWORDS = {
    "Levée de fonds": ["lève", "levée", "série a", "series a", "seed", "funding", "raises", "tour de table", "financement"],
    "Acquisition": ["acquiert", "acquisition", "rachète", "rachat", "acquired", "acquires"],
    "Fusion": ["fusion", "merger"],
    "IPO": ["ipo", "introduction en bourse"],
    "Nomination": ["nomme", "nommé", "nommée", "nomination", "appoints", "rejoint en tant que"],
    "Recrutement dirigeant": ["ceo", "directeur général", "directrice générale", "cfo", "cto"],
    "Nouveau partenariat": ["partenariat", "partenaire", "partnership", "s'associe", "collaboration"],
    "Nouveau client": ["client", "choisit", "fait confiance", "déploie chez"],
    "Contrat gagné": ["contrat", "remporte", "appel d'offres"],
    "Expansion internationale": ["international", "s'implante", "expansion", "ouvre un bureau"],
    "Lancement produit": ["lance", "lancement", "dévoile", "launch", "nouvelle offre"],
    "Nouvelle fonctionnalité": ["fonctionnalité", "feature", "mise à jour"],
    "IA": [" ia ", "intelligence artificielle", " ai ", "machine learning", "llm", "agentique"],
    "Data": ["data", "données"],
    "Cybersécurité": ["cyber", "sécurité informatique"],
    "Cloud": ["cloud", "saas"],
    "Robotique": ["robot"],
    "Quantique": ["quantique", "quantum"],
    "Deeptech": ["deeptech", "deep tech"],
    "Santé": ["santé", "patient", "médical", "clinique", "thérap", "biotech", "health"],
    "Climat": ["climat", "climate"],
    "Décarbonation": ["carbone", "décarbon", "co2"],
    "Biodiversité": ["biodiversité"],
    "ESG": ["esg", "rse"],
    "Industrie": ["industrie", "industriel", "usine", "supply chain", "production"],
}
PRIORITY = {"Levée de fonds", "Acquisition", "Fusion", "IPO", "Recrutement dirigeant", "Nomination"}


def fold(text):
    text = unicodedata.normalize("NFD", text or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", text)


def strip_html(text):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", text or ""))).strip()


def url_key(url):
    p = urllib.parse.urlparse(url)
    return (p.netloc.lower().removeprefix("www.") + p.path.rstrip("/").lower()) or url.lower()


def title_key(company, title):
    return company + ":" + re.sub(r"[^a-z0-9]+", " ", fold(title)).strip()[:90]


def get(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def parse_date(value):
    if not value:
        return None
    try:
        d = parsedate_to_datetime(value)
    except (TypeError, ValueError):
        try:
            d = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone.utc)


def parse_feed(raw):
    items = []
    root = ET.fromstring(raw)
    ns = {"a": "http://www.w3.org/2005/Atom"}
    for it in root.iter("item"):
        items.append({
            "title": strip_html(it.findtext("title")),
            "url": (it.findtext("link") or "").strip(),
            "date": parse_date(it.findtext("pubDate") or it.findtext("{http://purl.org/dc/elements/1.1/}date")),
            "text": strip_html(it.findtext("description"))[:800],
            "source": strip_html(it.findtext("source")),
        })
    for e in root.findall("a:entry", ns):
        link = e.find("a:link", ns)
        items.append({
            "title": strip_html(e.findtext("a:title", namespaces=ns)),
            "url": link.get("href") if link is not None else "",
            "date": parse_date(e.findtext("a:published", namespaces=ns) or e.findtext("a:updated", namespaces=ns)),
            "text": strip_html(e.findtext("a:summary", namespaces=ns) or e.findtext("a:content", namespaces=ns))[:800],
            "source": "",
        })
    return [i for i in items if i["title"] and i["url"]]


def google_news(name):
    q = urllib.parse.quote(f'"{name}" when:{WINDOW_DAYS}d')
    url = f"https://news.google.com/rss/search?q={q}&hl=fr&gl=FR&ceid=FR:fr"
    items = parse_feed(get(url))
    for i in items:
        i["sourceType"] = "Presse"
        # Google News ajoute " - Média" à la fin du titre.
        if i["source"] and i["title"].endswith(" - " + i["source"]):
            i["title"] = i["title"][: -len(i["source"]) - 3]
    return items


def discover_feeds(website):
    found = []
    try:
        page = get(website, timeout=15).decode("utf-8", "ignore")
        for m in re.finditer(r"<link[^>]+>", page, re.I):
            tag = m.group(0)
            if re.search(r"application/(rss|atom)\+xml", tag, re.I):
                href = re.search(r'href=["\']([^"\']+)', tag, re.I)
                if href:
                    found.append(urllib.parse.urljoin(website, html.unescape(href.group(1))))
    except Exception:
        pass
    if not found:
        for path in ("/feed", "/rss.xml", "/blog/feed", "/feed.xml", "/fr/feed", "/news/feed"):
            candidate = urllib.parse.urljoin(website, path)
            try:
                parse_feed(get(candidate, timeout=10))
                found.append(candidate)
                break
            except Exception:
                continue
    return [f for f in dict.fromkeys(found) if "comments" not in f][:3]


def site_items(company, feeds_cache):
    website = company.get("websiteUrl")
    if not website or "linkedin.com" in website:
        return []
    entry = feeds_cache.get(website)
    stale = not entry or entry.get("checked", "") < (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    if stale:
        entry = {"feeds": discover_feeds(website), "checked": datetime.now(timezone.utc).isoformat()}
        feeds_cache[website] = entry
    items = []
    for feed in entry["feeds"]:
        try:
            for i in parse_feed(get(feed)):
                i["sourceType"] = "Blog"
                i["official"] = True
                items.append(i)
        except Exception:
            continue
    return items


def keyword_enrich(company, item):
    text = " " + fold(item["title"] + " " + item["text"]) + " "
    cats = [c for c, words in KEYWORDS.items() if any(fold(w) in text for w in words)] or ["Corporate"]
    high = bool(PRIORITY.intersection(cats)) or ("Nouveau partenariat" in cats and "strat" in text)
    summary = item["text"] or item["title"]
    return {
        "relevant": True,
        "title": item["title"],
        "executiveSummary": summary[:240],
        "summary": summary[:600],
        "keyPoints": [],
        "keywords": [],
        "categories": cats[:5],
        "importance": 70 if high else 30,
        "highPriority": high,
    }


def mistral_enrich(company, item):
    prompt = (
        f"Entreprise : {company['searchName']} (studio d'origine : {company['studio']}).\n"
        f"Description : {company.get('description') or 'non renseignée'}\n"
        f"Site : {company.get('websiteUrl') or 'aucun'}\n\n"
        f"Actualité candidate :\nTitre : {item['title']}\nSource : {item.get('source') or item['url']}\nExtrait : {item['text']}\n\n"
        "Réponds en JSON avec les clés : relevant (booléen : true seulement si l'actualité concerne sans ambiguïté "
        "cette entreprise, attention aux homonymes), title (titre synthétique en français dont le sujet est l'entreprise), "
        "summary (3 phrases), executive_summary (1 phrase), key_points (2 à 4), keywords (3 à 6), "
        f"categories (une ou plusieurs parmi : {', '.join(CATEGORIES)}), importance (0-100), "
        "high_priority (true pour levée de fonds, acquisition, fusion, IPO, partenariat majeur, lancement produit stratégique, changement de direction). "
        "N'invente rien au-delà de l'extrait."
    )
    body = json.dumps({
        "model": MISTRAL_MODEL,
        "temperature": 0.1,
        "response_format": {"type": "json_object"},
        "messages": [{"role": "user", "content": prompt}],
    }).encode()
    req = urllib.request.Request(
        "https://api.mistral.ai/v1/chat/completions",
        data=body,
        headers={"Authorization": f"Bearer {MISTRAL_KEY}", "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        content = json.loads(r.read())["choices"][0]["message"]["content"]
    d = json.loads(content)
    cats = [c for c in d.get("categories", []) if c in CATEGORIES] or ["Corporate"]
    return {
        "relevant": bool(d.get("relevant", False)),
        "title": d.get("title") or item["title"],
        "executiveSummary": d.get("executive_summary", ""),
        "summary": d.get("summary", ""),
        "keyPoints": [str(x) for x in d.get("key_points", [])][:5],
        "keywords": [str(x) for x in d.get("keywords", [])][:8],
        "categories": cats,
        "importance": max(0, min(100, int(d.get("importance", 0) or 0))),
        "highPriority": bool(d.get("high_priority", False)),
    }


def is_mentioned(company, item):
    if item.get("official"):
        return True
    name = fold(company["searchName"])
    return name in fold(item["title"] + " " + item["text"])


def main():
    portfolio = json.loads((DATA / "portfolio.json").read_text(encoding="utf-8"))
    articles_path = DATA / "articles.json"
    articles = json.loads(articles_path.read_text(encoding="utf-8")) if articles_path.exists() else []
    feeds_path = DATA / "feeds.json"
    feeds_cache = json.loads(feeds_path.read_text(encoding="utf-8")) if feeds_path.exists() else {}

    seen_urls = {url_key(a["url"]) for a in articles}
    seen_titles = {title_key(a["company"], a["title"]) for a in articles}
    min_date = datetime.now(timezone.utc) - timedelta(days=WINDOW_DAYS)
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    added, errors = 0, 0

    for company in portfolio:
        try:
            candidates = []
            try:
                candidates += google_news(company["searchName"])
            except Exception as exc:
                print(f"[google news] {company['name']}: {exc}", file=sys.stderr)
            candidates += site_items(company, feeds_cache)
            count = 0
            for item in sorted(candidates, key=lambda i: i["date"] or min_date, reverse=True):
                if count >= MAX_NEW_PER_COMPANY:
                    break
                if not item["date"] or item["date"] < min_date:
                    continue
                if url_key(item["url"]) in seen_urls or not is_mentioned(company, item):
                    continue
                if title_key(company["name"], item["title"]) in seen_titles:
                    continue
                try:
                    info = mistral_enrich(company, item) if MISTRAL_KEY else keyword_enrich(company, item)
                    time.sleep(1.2 if MISTRAL_KEY else 0)
                except Exception as exc:
                    print(f"[mistral] {company['name']}: {exc}", file=sys.stderr)
                    info = keyword_enrich(company, item)
                if not info["relevant"]:
                    continue
                tkey = title_key(company["name"], info["title"])
                if tkey in seen_titles:
                    continue
                articles.append({
                    "company": company["name"],
                    "studio": company["studio"],
                    "publishedAt": item["date"].strftime("%Y-%m-%d"),
                    "detectedAt": now_iso,
                    "highPriority": info["highPriority"],
                    "importance": info["importance"],
                    "sourceType": item["sourceType"],
                    "url": item["url"],
                    "title": info["title"],
                    "executiveSummary": info["executiveSummary"],
                    "summary": info["summary"],
                    "categories": info["categories"],
                    "keyPoints": info["keyPoints"],
                    "keywords": info["keywords"],
                })
                seen_urls.add(url_key(item["url"]))
                seen_titles.add(tkey)
                seen_titles.add(title_key(company["name"], item["title"]))
                added += 1
                count += 1
            time.sleep(1)
        except Exception as exc:
            errors += 1
            print(f"[erreur] {company['name']}: {exc}", file=sys.stderr)

    articles.sort(key=lambda a: (a["publishedAt"], a["detectedAt"]), reverse=True)
    articles_path.write_text(json.dumps(articles, ensure_ascii=False, indent=1), encoding="utf-8")
    feeds_path.write_text(json.dumps(feeds_cache, ensure_ascii=False, indent=1), encoding="utf-8")
    meta = {"lastRun": now_iso, "added": added, "errors": errors, "companies": len(portfolio), "enrichment": "Mistral" if MISTRAL_KEY else "mots-clés"}
    (DATA / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False))


if __name__ == "__main__":
    main()
