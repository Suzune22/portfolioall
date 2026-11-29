# Folio.ci

Créez votre portfolio en ligne en quelques minutes : remplissez vos informations, choisissez un style, publiez.
Chaque utilisateur obtient une adresse à son nom, par exemple `suzune22.github.io/portfolioall/aya-kone`.

- **5 styles** : Nuit étoilée, Minimal, Éditorial, Néon, Nature.
- **Aperçu en direct** dans l'éditeur, sur ordinateur et sur téléphone.
- **Comptes et stockage** avec [Supabase](https://supabase.com) (offre gratuite suffisante pour démarrer).
- **Aucune étape de compilation** : HTML, CSS et JavaScript simples, hébergés sur GitHub Pages.

## Structure

| Fichier | Rôle |
|---|---|
| `index.html` | Page d'accueil avec les 5 styles en miniature |
| `app.html`, `js/app.js`, `css/app.css` | Éditeur : connexion, formulaire, choix du style, aperçu, publication |
| `404.html`, `p.html` | Page publique d'un portfolio (`/portfolioall/<adresse>` ou `p.html?u=<adresse>`) |
| `js/render.js` | Moteur de rendu : données + style → page HTML. Les 5 styles y sont définis. |
| `js/store.js` | Stockage : Supabase, ou mode démo dans le navigateur |
| `js/config.js` | Adresse et clé publique Supabase |
| `supabase/schema.sql` | Table, règles d'accès et stockage des photos |

## Mode démo

Tant que `js/config.js` est vide, le site tourne en **mode démo** : l'éditeur fonctionne, mais le portfolio
est enregistré dans le navigateur seulement. C'est pratique pour essayer, pas pour publier.

## Mise en ligne (environ 15 minutes)

### 1. Supabase

1. Créez un compte sur supabase.com, puis **New project** (région la plus proche : Europe, par exemple Paris ou Francfort).
2. Ouvrez **SQL Editor → New query**, collez tout le contenu de `supabase/schema.sql`, puis cliquez sur **Run**.
3. Ouvrez **Project Settings → API** et copiez :
   - **Project URL** ;
   - la clé **anon** (ou **publishable**). Ne copiez jamais la clé `service_role` : elle donne tous les droits.
4. Collez ces deux valeurs dans `js/config.js` (`SUPABASE_URL` et `SUPABASE_ANON_KEY`).
   Elles sont publiques par conception : la sécurité vient des règles d'accès du fichier SQL.
5. Ouvrez **Authentication → URL Configuration** :
   - **Site URL** : `https://suzune22.github.io/portfolioall/app.html` ;
   - **Redirect URLs** : ajoutez la même adresse.

### 2. GitHub Pages

Dans le dépôt : **Settings → Pages → Deploy from a branch → main → / (root) → Save**.
Le site est en ligne après une ou deux minutes à `https://suzune22.github.io/portfolioall/`.

### 3. Nom de domaine (plus tard)

Pour utiliser `folio.ci`, achetez le domaine, ajoutez-le dans **Settings → Pages → Custom domain**,
puis remplacez `BASE_PATH: '/portfolioall/'` par `BASE_PATH: '/'` dans `js/config.js`.
Mettez aussi à jour les adresses de l'étape 1.5.

## Sécurité

- Tout le contenu saisi est échappé avant affichage ; les liens n'acceptent que `https://`, `mailto:` et `tel:`.
- Règles d'accès (RLS) : chacun ne peut lire que les portfolios publiés et le sien, et ne modifie que le sien.
- Les photos sont réduites à 1000 px dans le navigateur, puis rangées dans un dossier par compte (5 Mo maximum).

## Limites connues

- Sur GitHub Pages, les adresses `/portfolioall/<adresse>` passent par la page 404 : elles s'affichent normalement,
  mais les moteurs de recherche les indexent mal. Un hébergeur avec réécriture d'adresses (Netlify, Vercel,
  Cloudflare Pages) corrigera cela.
- L'offre gratuite de Supabase met le projet en pause après une semaine sans visite ; il redémarre en un clic.
