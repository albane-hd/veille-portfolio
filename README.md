# Veille portefeuille : startup studios et participations

Ce site de veille est **autonome** : il ne dépend ni de Dust ni d'aucun compte payant. Il tourne sur **GitHub**, qui est gratuit :

- **GitHub Pages** héberge le site, accessible à tous via une adresse du type `https://VOTRE-NOM.github.io/veille-portfolio/` ;
- **GitHub Actions** lance chaque matin la collecte des actualités et met à jour le site tout seul.

Le site contient déjà les **140 entreprises** de votre fichier et l'historique des actualités collectées.

---

## Mise en ligne (une seule fois, environ 10 minutes, sans coder)

1. **Créer un compte GitHub** gratuit sur https://github.com/signup.
2. **Créer un dépôt** : bouton **New repository**.
   - Nom : `veille-portfolio`
   - Visibilité : **Public**. Avec un compte gratuit, GitHub Pages exige un dépôt public : le contenu du site sera donc public, voir « Confidentialité » plus bas.
   - Cliquez sur **Create repository**.
3. **Déposer les fichiers** : lien **uploading an existing file**. Faites glisser **tout le contenu** du dossier décompressé, y compris les dossiers `.github`, `assets`, `data` et `scripts`, puis cliquez sur **Commit changes**.
   - Si le dossier `.github` (masqué) ne passe pas : sur Mac, faites `Cmd + Maj + .` dans le Finder pour l'afficher. Vous pouvez aussi créer le fichier à la main via **Add file > Create new file** en tapant le nom `.github/workflows/veille.yml`, puis en collant son contenu.
4. **Activer le site** : **Settings > Pages**. Sous « Branch », choisissez `main` et `/ (root)`, puis **Save**. Après une à deux minutes, l'adresse du site s'affiche en haut de la page.
5. **Autoriser la mise à jour automatique** : **Settings > Actions > General**. Sous « Workflow permissions », cochez **Read and write permissions**, puis **Save**.
6. **Tester** : onglet **Actions > Veille quotidienne > Run workflow**. Le premier passage prend 10 à 20 minutes.

Ensuite, la collecte tourne **chaque jour à 5 h UTC**, sans rien faire.

## Résumés et classification par IA (optionnel, recommandé)

Sans clé, le site fonctionne : les actualités sont classées par mots-clés et le résumé reprend l'extrait de l'article.
Avec l'API Mistral, chaque actualité reçoit un titre synthétique, un résumé en 3 phrases, un résumé en 1 phrase, des points clés et des catégories. L'IA écarte aussi les homonymes.

1. Créez une clé sur https://console.mistral.ai. Le plan « Experiment » est gratuit, dans la limite de quotas.
2. Dans le dépôt GitHub : **Settings > Secrets and variables > Actions > New repository secret**.
   - Name : `MISTRAL_API_KEY`
   - Secret : votre clé

## Sources surveillées

| Source | Méthode |
| --- | --- |
| Presse et médias en ligne | Flux RSS public de Google News, recherche sur le nom exact de l'entreprise |
| Blog, newsroom, communiqués du site officiel | Flux RSS/Atom détectés automatiquement sur chaque site (revérifiés chaque semaine) |
| LinkedIn | Non collecté automatiquement : LinkedIn bloque les robots et son API officielle demande une autorisation de LinkedIn. Les liens LinkedIn de chaque entreprise sont affichés dans l'onglet Portefeuille. |

Les doublons sont éliminés par adresse et par titre, et tout l'historique est conservé dans `data/articles.json`.

## Modifier le portefeuille

Éditez `data/portfolio.json` directement sur GitHub (icône crayon). Chaque entreprise a la forme suivante :

```json
{ "name": "Flowlity", "searchName": "Flowlity", "kind": "Startup", "studio": "OSS VENTURES",
  "linkedinUrl": "https://www.linkedin.com/company/...", "websiteUrl": "https://www.flowlity.com", "description": "...", "status": "En activité" }
```

`searchName` est le nom recherché dans la presse : mettez le nom commercial le plus distinctif.

## Version hors ligne

`veille-hors-ligne.html` est un fichier unique qui s'ouvre d'un double-clic, sans internet ni serveur. Il est régénéré à chaque mise à jour quotidienne. Vous pouvez l'envoyer par e-mail ou l'archiver.

## Confidentialité

Un dépôt public signifie que le site et ses données (liste du portefeuille, actualités) sont visibles par toute personne qui en connaît l'adresse. Pour un site privé gratuit, gardez le dépôt **privé** et connectez-le à **Cloudflare Pages** (gratuit). Cloudflare Access permet alors de restreindre l'accès à des adresses e-mail précises.

## Bon à savoir

- GitHub peut suspendre les tâches planifiées d'un dépôt sans activité pendant 60 jours. Si la date de « Dernière mise à jour » se fige, relancez la tâche via **Actions > Run workflow** et réactivez-la si GitHub le propose.
- Pour lancer une mise à jour à la main : **Actions > Veille quotidienne > Run workflow**.
