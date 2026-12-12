(function () {
  "use strict";
  var TABS = [["synthese", "Synthèse"], ["actualites", "Actualités"], ["portefeuille", "Portefeuille"], ["alertes", "Alertes"]];
  var THEMES = [
    ["IA & Data", ["IA", "Data"]], ["Deeptech", ["Deeptech", "Quantique", "Robotique", "Technologie", "Innovation"]],
    ["Santé", ["Santé"]], ["Industrie", ["Industrie"]], ["Climat & Impact", ["Climat", "Décarbonation", "Biodiversité", "ESG", "Impact"]],
    ["Cyber & Cloud", ["Cybersécurité", "Cloud"]], ["Financement & M&A", ["Levée de fonds", "Acquisition", "Fusion", "IPO"]],
    ["Business", ["Business", "Nouveau client", "Nouveau partenariat", "Contrat gagné", "Expansion internationale"]],
    ["Produit", ["Produit", "Lancement produit", "Nouvelle fonctionnalité", "Roadmap"]], ["Gouvernance", ["Recrutement dirigeant", "Nomination", "Corporate"]]
  ];
  var DAY = 86400000;
  var S = { tab: "synthese", q: "", studio: "", cat: "", period: "30", hp: false, open: {} };
  var P = [], A = [], M = {};
  var main = document.getElementById("main");

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function safeUrl(u) { return /^https?:\/\//i.test(u || "") ? esc(u) : "#"; }
  function iso(n) { return new Date(Date.now() - n * DAY).toISOString().slice(0, 10); }
  function fdate(d) { return new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); }
  function companyOf(a) { return P.find(function (p) { return p.name === a.company && p.studio === a.studio; }); }

  function lineage(a) {
    var c = companyOf(a), isStudio = c && c.kind === "Studio";
    return '<div class="lin"><span class="st">' + esc(a.studio) + "</span>" + (isStudio ? '<span class="muted">(studio)</span>' : '<span class="muted">›</span><span class="co">' + esc(a.company) + "</span>") + "</div>";
  }
  function article(a, i) {
    var key = a.url + i, open = S.open[key];
    var h = '<div class="art"><div class="line">' + lineage(a) + '<div class="small muted">' + (a.highPriority ? '<span class="hp">High Priority</span> ' : "") + esc(a.sourceType) + " · " + fdate(a.publishedAt) + "</div></div>";
    h += '<a class="ttl" target="_blank" rel="noopener" href="' + safeUrl(a.url) + '">' + esc(a.title) + " ↗</a>";
    if (a.executiveSummary) h += '<div class="muted small" style="font-size:14px;margin-top:4px">' + esc(a.executiveSummary) + "</div>";
    h += '<div class="chips">' + a.categories.map(function (c) { return '<button class="chip" data-pick="' + esc(c) + '">' + esc(c) + "</button>"; }).join("");
    if (a.summary || (a.keyPoints || []).length) h += '<button class="more" data-open="' + esc(key) + '">' + (open ? "Masquer ▲" : "Résumé détaillé ▼") + "</button>";
    h += "</div>";
    if (open) {
      h += '<div class="detail"><p style="margin-top:0">' + esc(a.summary) + "</p>";
      if ((a.keyPoints || []).length) h += "<ul>" + a.keyPoints.map(function (k) { return "<li>" + esc(k) + "</li>"; }).join("") + "</ul>";
      if ((a.keywords || []).length) h += '<div class="chips">' + a.keywords.map(function (k) { return '<button class="chip" data-pick="' + esc(k) + '">#' + esc(k) + "</button>"; }).join("") + "</div>";
      h += '<div class="small muted" style="margin-top:8px">Score d\'importance : ' + esc(a.importance) + "/100</div></div>";
    }
    return h + "</div>";
  }
  function bars(rows, empty) {
    if (!rows.length) return '<p class="muted small">' + empty + "</p>";
    var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
    return rows.map(function (r) {
      return '<div class="bar"><div class="row"><span>' + (r[2] ? '<span class="small muted">' + esc(r[2]) + " › </span>" : "") + esc(r[0]) + '</span><span class="muted">' + r[1] + '</span></div><div class="track"><div class="fill" style="width:' + Math.max(4, r[1] / max * 100) + '%"></div></div></div>';
    }).join("");
  }
  function count(list, fn) { var m = {}; list.forEach(function (a) { var k = fn(a); if (k) m[k] = (m[k] || 0) + 1; }); return m; }

  function synthese() {
    var d7 = iso(7), d30 = iso(30);
    var in30 = A.filter(function (a) { return a.publishedAt >= d30; });
    var hp = in30.filter(function (a) { return a.highPriority; }).length;
    var st = count(in30, function (a) { return a.studio; });
    var su = count(in30, function (a) { var c = companyOf(a); return c && c.kind !== "Studio" ? a.studio + "|" + a.company : null; });
    var studioRows = Object.keys(st).map(function (k) { return [k, st[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8);
    var startupRows = Object.keys(su).map(function (k) { var p = k.split("|"); return [p[1], su[k], p[0]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8);
    var themeRows = THEMES.map(function (t) { return [t[0], in30.filter(function (a) { return a.categories.some(function (c) { return t[1].indexOf(c) >= 0; }); }).length]; }).filter(function (r) { return r[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; });
    var weeks = [];
    for (var w = 11; w >= 0; w--) {
      var from = iso((w + 1) * 7), to = iso(w * 7);
      weeks.push([new Date(Date.now() - w * 7 * DAY).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }), A.filter(function (a) { return a.publishedAt > from && a.publishedAt <= to; }).length]);
    }
    var wmax = Math.max.apply(null, weeks.map(function (x) { return x[1]; }).concat([1]));
    var studios = P.filter(function (p) { return p.kind === "Studio"; }).length;
    var h = '<div class="grid k5">' +
      kpi("Studios", studios) + kpi("Startups", P.length - studios) + kpi("News 7 jours", A.filter(function (a) { return a.publishedAt >= d7; }).length, "var(--primary)") +
      kpi("News 30 jours", in30.length) + kpi("High priority 30 j", hp, "var(--danger)") + "</div>";
    h += '<div class="grid c3"><div class="card"><h2>Flux d\'actualités, 12 semaines</h2><div class="small muted">Publications détectées par semaine</div><div class="chart">' +
      weeks.map(function (x) { return '<div class="col"><span class="n">' + x[1] + '</span><div class="b" style="height:' + (x[1] / wmax * 140) + 'px"></div><span class="x">' + x[0] + "</span></div>"; }).join("") +
      '</div></div><div class="card"><h2>Vue thématique</h2><div class="small muted" style="margin-bottom:12px">30 derniers jours</div>' + bars(themeRows, "Aucune actualité classée.") + "</div></div>";
    h += '<div class="grid c2"><div class="card"><h2 style="margin-bottom:12px">Studios les plus actifs</h2>' + bars(studioRows, "Pas d'activité sur 30 jours.") +
      '</div><div class="card"><h2 style="margin-bottom:12px">Startups les plus actives</h2>' + bars(startupRows, "Pas d'activité sur 30 jours.") + "</div></div>";
    h += '<div class="card"><h2>Dernières actualités</h2>' + A.slice(0, 6).map(article).join("") + "</div>";
    return h;
  }
  function kpi(l, v, color) { return '<div class="card kpi"><div class="l">' + l + '</div><div class="v"' + (color ? ' style="color:' + color + '"' : "") + ">" + v + "</div></div>"; }

  function filtered() {
    var q = S.q.trim().toLowerCase(), min = S.period === "all" ? "" : iso(Number(S.period));
    return A.filter(function (a) {
      if (min && a.publishedAt < min) return false;
      if (S.studio && a.studio !== S.studio) return false;
      if (S.cat && a.categories.indexOf(S.cat) < 0) return false;
      if (S.hp && !a.highPriority) return false;
      if (!q) return true;
      var hay = [a.title, a.summary, a.executiveSummary, a.company, a.studio, a.categories.join(" "), (a.keywords || []).join(" ")].join(" ").toLowerCase();
      return q.split(/\s+/).every(function (t) { return hay.indexOf(t) >= 0; });
    });
  }
  function actualites() {
    var studios = uniq(P.map(function (p) { return p.studio; }));
    var cats = uniq([].concat.apply([], A.map(function (a) { return a.categories; }))).sort();
    var list = filtered();
    return '<div class="card"><input class="search" id="q" placeholder="Studio, startup, mot-clé, catégorie… (ex. IA, levée, supply chain)" value="' + esc(S.q) + '">' +
      '<div class="filters"><select id="fs"><option value="">Tous les studios</option>' + studios.map(function (s) { return "<option" + (s === S.studio ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") + "</select>" +
      '<select id="fc"><option value="">Toutes catégories</option>' + cats.map(function (s) { return "<option" + (s === S.cat ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") + "</select>" +
      '<select id="fp">' + [["7", "7 jours"], ["30", "30 jours"], ["90", "90 jours"], ["all", "Tout l'historique"]].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === S.period ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>" +
      '<button class="btn ghost' + (S.hp ? " on" : "") + '" id="fh">High Priority</button><button class="btn ghost" id="fr">Réinitialiser</button></div>' +
      '<div class="small muted" style="margin-top:10px" id="cnt">' + list.length + ' actualité(s)</div><div id="list">' + list.slice(0, 300).map(article).join("") +
      (list.length ? "" : '<p class="muted">Aucune actualité ne correspond à ces critères.</p>') + "</div></div>";
  }
  function uniq(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }); }

  function portefeuille() {
    return '<div class="grid c2">' + uniq(P.map(function (p) { return p.studio; })).map(function (s) {
      var members = P.filter(function (p) { return p.studio === s; });
      var head = members.find(function (p) { return p.kind === "Studio"; });
      var n = A.filter(function (a) { return a.studio === s; }).length;
      return '<div class="card studio"><div style="display:flex;justify-content:space-between;gap:8px"><div><button class="link" data-studio="' + esc(s) + '"><h2>' + esc(s) + '</h2></button><div class="small muted">' +
        (members.length - (head ? 1 : 0)) + " startups · " + n + " actualités</div></div>" + (head ? icons(head) : "") + "</div>" +
        members.filter(function (p) { return p.kind !== "Studio"; }).map(function (p) {
          var k = A.filter(function (a) { return a.company === p.name && a.studio === s; }).length;
          return '<div class="item"><span><button class="link" data-pick="' + esc(p.name) + '">' + esc(p.name) + "</button>" + (p.status && p.status !== "En activité" ? ' <span class="small muted">' + esc(p.status) + "</span>" : "") + '</span><span><span class="small muted">' + k + "</span>" + icons(p) + "</span></div>";
        }).join("") + "</div>";
    }).join("") + "</div>";
  }
  function icons(p) {
    return '<span class="icons">' + (p.websiteUrl ? '<a target="_blank" rel="noopener" href="' + safeUrl(p.websiteUrl) + '">Site</a>' : "") + (p.linkedinUrl ? '<a target="_blank" rel="noopener" href="' + safeUrl(p.linkedinUrl) + '">LinkedIn</a>' : "") + "</span>";
  }

  function alertes() {
    var d30 = iso(30), last = M.lastRun ? Date.parse(M.lastRun) : Date.now();
    var hp = A.filter(function (a) { return a.highPriority && a.publishedAt >= d30; });
    var recent = A.filter(function (a) { return Date.parse(a.detectedAt) >= last - DAY; });
    return '<div class="card" style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center"><div><h2>Digest du matin</h2><div class="small muted">' + recent.length + " détection(s) lors de la dernière mise à jour · " + hp.length + ' alerte(s) critique(s) sur 30 jours</div></div><button class="btn" id="copy">Copier le digest pour e-mail</button></div>' +
      '<div class="card"><h2 style="color:var(--danger)">High Priority, 30 jours</h2><div class="small muted">Levées, acquisitions, fusions, partenariats majeurs, lancements stratégiques, changements de direction</div>' + (hp.map(article).join("") || '<p class="muted">Aucune alerte prioritaire.</p>') + "</div>" +
      '<div class="card"><h2>Détectées lors de la dernière mise à jour</h2>' + (recent.map(article).join("") || '<p class="muted">Rien de nouveau.</p>') + "</div>";
  }
  function digestText() {
    var d30 = iso(30), last = M.lastRun ? Date.parse(M.lastRun) : Date.now();
    var hp = A.filter(function (a) { return a.highPriority && a.publishedAt >= d30; }).slice(0, 15);
    var recent = A.filter(function (a) { return Date.parse(a.detectedAt) >= last - DAY; });
    var L = ["Veille portefeuille, " + new Date().toLocaleDateString("fr-FR"), "", "Actualités critiques (30 j) : " + hp.length];
    hp.forEach(function (a) { L.push("• [" + a.studio + " › " + a.company + "] " + a.title + " (" + fdate(a.publishedAt) + ") " + a.url); });
    L.push("", "Nouvelles détections : " + recent.length);
    recent.forEach(function (a) { L.push("• [" + a.studio + " › " + a.company + "] " + a.title + " " + a.url); });
    return L.join("\n");
  }

  function render() {
    document.getElementById("tabs").innerHTML = TABS.map(function (t) { return '<button class="tab' + (S.tab === t[0] ? " on" : "") + '" data-tab="' + t[0] + '">' + t[1] + "</button>"; }).join("");
    main.innerHTML = S.tab === "actualites" ? actualites() : S.tab === "portefeuille" ? portefeuille() : S.tab === "alertes" ? alertes() : synthese();
    var q = document.getElementById("q");
    if (q) {
      q.addEventListener("input", function () { S.q = q.value; var list = filtered(); document.getElementById("cnt").textContent = list.length + " actualité(s)"; document.getElementById("list").innerHTML = list.slice(0, 300).map(article).join("") || '<p class="muted">Aucune actualité ne correspond à ces critères.</p>'; });
      document.getElementById("fs").onchange = function (e) { S.studio = e.target.value; render(); };
      document.getElementById("fc").onchange = function (e) { S.cat = e.target.value; render(); };
      document.getElementById("fp").onchange = function (e) { S.period = e.target.value; render(); };
      document.getElementById("fh").onclick = function () { S.hp = !S.hp; render(); };
      document.getElementById("fr").onclick = function () { S.q = ""; S.studio = ""; S.cat = ""; S.hp = false; render(); };
    }
    var copy = document.getElementById("copy");
    if (copy) copy.onclick = function () {
      var t = digestText();
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { copy.textContent = "Copié"; }, function () { window.prompt("Copiez le digest :", t); });
    };
  }
  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("[data-tab],[data-pick],[data-open],[data-studio]") : null;
    if (!el) return;
    if (el.dataset.tab) { location.hash = el.dataset.tab; return; }
    if (el.dataset.pick) { S.q = el.dataset.pick; S.cat = ""; S.studio = ""; S.period = "all"; go("actualites"); }
    if (el.dataset.studio) { S.studio = el.dataset.studio; S.q = ""; S.period = "all"; go("actualites"); }
    if (el.dataset.open) { S.open[el.dataset.open] = !S.open[el.dataset.open]; if (S.tab === "actualites") { var y = window.scrollY; render(); window.scrollTo(0, y); } else render(); }
  });
  function go(t) { if (location.hash === "#" + t) { S.tab = t; render(); } else location.hash = t; window.scrollTo(0, 0); }
  window.addEventListener("hashchange", function () { var h = location.hash.slice(1); S.tab = TABS.some(function (t) { return t[0] === h; }) ? h : "synthese"; render(); });

  function start(data) {
    P = data.portfolio; A = data.articles; M = data.meta || {};
    var studios = P.filter(function (p) { return p.kind === "Studio"; }).length;
    document.getElementById("subtitle").textContent = studios + " studios · " + (P.length - studios) + " startups · " + A.length + " actualités archivées";
    document.getElementById("lastrun").textContent = M.lastRun ? "Dernière mise à jour : " + new Date(M.lastRun).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "";
    var h = location.hash.slice(1); S.tab = TABS.some(function (t) { return t[0] === h; }) ? h : "synthese";
    render();
  }
  if (window.__VEILLE_DATA__) { start(window.__VEILLE_DATA__); return; }
  function j(u) { return fetch(u + "?v=" + Date.now()).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  Promise.all([j("data/portfolio.json"), j("data/articles.json"), j("data/meta.json").catch(function () { return {}; })])
    .then(function (r) { start({ portfolio: r[0], articles: r[1], meta: r[2] }); })
    .catch(function () { main.innerHTML = '<div class="card" style="color:var(--danger)">Impossible de charger les données. Ouvrez le site via son adresse web (GitHub Pages) ou utilisez la version « hors ligne ».</div>'; });
})();
