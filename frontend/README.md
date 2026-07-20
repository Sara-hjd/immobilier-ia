# IMMO-AI — Frontend

> Interface utilisateur de la plateforme d'analyse immobilière intelligente pour le marché **marocain**.  
> Stack : **React 19 · Vite · React Router DOM v6 · Bootstrap 5 · Axios · Recharts · React Icons · jsPDF · Leaflet · leaflet.heat · react-leaflet-cluster**

---

## Table des matières

1. [Stack technique](#stack-technique)
2. [Installation et démarrage](#installation-et-démarrage)
3. [Structure du projet](#structure-du-projet)
4. [Pages](#pages)
5. [Composants clés](#composants-clés)
6. [Fonctionnalités](#fonctionnalités)
7. [Communication avec le backend](#communication-avec-le-backend)
8. [Variables d'environnement](#variables-denvironnement)

---

## Stack technique

| Outil | Rôle |
|---|---|
| React 19 + Vite | Framework UI + bundler |
| React Router DOM v6 | Routing SPA |
| Axios | Appels API REST |
| Bootstrap 5 | Grille et utilitaires CSS |
| React Icons (Remix Icons) | Icônes |
| Recharts | Graphiques dashboard |
| jsPDF | Génération de rapports PDF côté client |
| Leaflet + React-Leaflet | Carte interactive (fiche bien + page `/carte`) |
| react-leaflet-cluster | Regroupement de markers sur la carte |
| leaflet.heat | Heatmap des prix/m² sur la carte |
| Esri WorldImagery | Tuile satellite (via TileLayer Leaflet, sans lib supplémentaire) |
| UUID | Identifiant de session anonyme (LocalStorage) |

---

## Installation et démarrage

```bash
# 1. Installer les dépendances
npm install

# 2. Configurer l'API (optionnel si le backend tourne sur :8000)
# Créer un fichier .env.local
echo "VITE_API_URL=http://localhost:8000/api" > .env.local

# 3. Démarrer en développement
npm run dev
# → http://localhost:5173

# 4. Build de production
npm run build
```

> Le backend FastAPI doit tourner sur `http://localhost:8000` (ou l'URL définie dans `VITE_API_URL`).

---

## Structure du projet

```
frontend/src/
├── App.jsx                        # Routing global (React Router v6)
├── main.jsx                       # Entrée : Bootstrap import + UUID session init
│
├── pages/
│   ├── LandingPage.jsx            # Page d'accueil avec stats marché et CTA
│   ├── BiensPage.jsx              # Listing paginé avec filtres avancés + comparateur
│   ├── BienDetailPage.jsx         # Fiche complète : analyse IA, carte, PDF export
│   ├── ComparePage.jsx            # Comparaison côte-à-côte de 2-3 biens + export Excel
│   ├── MapPage.jsx                # Carte interactive : markers, heatmap prix/m², clusters
│   ├── FavorisPage.jsx            # Favoris de la session avec notes personnelles
│   ├── DashboardPage.jsx          # Statistiques marché (graphiques Recharts)
│   └── NotFoundPage.jsx           # Page 404
│
├── components/
│   ├── layout/
│   │   ├── Navbar.jsx             # Navigation avec liens actifs
│   │   └── Footer.jsx             # Pied de page
│   ├── immobilier/
│   │   ├── BienCard.jsx           # Carte propriété (favori + comparateur toggle)
│   │   └── FiltresBar.jsx         # Barre de filtres avec quartier dynamique
│   ├── chat/
│   │   └── FloatingChat.jsx       # Chatbot flottant (icône bulle, historique)
│   └── ui/
│       ├── Skeleton.jsx           # Squelette de chargement
│       └── EmptyState.jsx         # État vide avec icône et message
│
├── services/
│   └── api.js                     # Toutes les fonctions Axios (+ downloadExcelBiens)
│
├── utils/
│   ├── generateBienPDF.js         # Générateur PDF jsPDF (rapport 2 pages)
│   └── compareStore.js            # LocalStorage : IDs sélectionnés pour comparaison
│
└── styles/
    ├── variables.css              # Design system (couleurs, espacement, radius...)
    └── global.css                 # Reset + animations globales
```

---

## Pages

### `LandingPage` — `/`
Page d'accueil marketing avec :
- Hero section avec CTA "Découvrir les biens"
- Statistiques marché en temps réel (total biens, prix moyen, villes couvertes)
- Section fonctionnalités et agents IA

### `BiensPage` — `/biens`
Listing principal avec :
- **Filtres avancés** (`FiltresBar`) : recherche texte, ville, **quartier dynamique**, type de bien, transaction (Tout/Vente/Location), prix min/max, bonnes affaires
- **Filtre quartier** : apparaît automatiquement quand une ville est sélectionnée, alimenté par `GET /biens/quartiers?ville=X`
- Grille responsive de `BienCard` avec états de chargement (skeletons)
- Pagination intelligente avec ellipses
- **Barre de comparaison sticky** : sélection jusqu'à 3 biens, bouton **"Excel"** (export direct) + bouton "Comparer maintenant"

### `BienDetailPage` — `/biens/:id`
Fiche complète d'un bien :
- Galerie photos (carousel)
- **Score IA** : barre de progression colorée + badge recommandation (acheter/négocier/surveiller/éviter)
- **6 KPI** : surface, pièces, chambres, étage, année, DPE
- **Mini-carte Leaflet** : localisation GPS du bien
- **Analyse IA complète** (si analyse terminée) :
  - Agent 1 — Analyse qualitative : points forts/faibles, alertes, conformité
  - Agent 2 — Estimation du prix : tableau prix annoncé vs estimé, fourchette, écart
  - Agent 3 — Rénovation : coûts, travaux urgents/optionnels, ROI
  - Agent 4 — Rentabilité : 4 KPI (rendement brut/net, cashflow, verdict) + 3 scénarios
  - Agent 5 — Quartier : score, services de proximité, atouts/vigilances
- **Chatbot intégré** pour poser des questions sur le bien
- Sidebar : prix, prix/m², bouton lancer analyse, bouton comparer, **bouton Exporter PDF**

### `ComparePage` — `/comparaison?ids=1,2,3`
Comparaison côte-à-côte de 2 ou 3 biens :
- Cartes de présentation avec badge "Meilleur choix" (fond vert)
- Tableau de comparaison : prix, surface, prix/m², score IA, pièces, type de transaction
- Mise en valeur automatique des meilleures valeurs (fond coloré)
- Section "Pourquoi meilleur choix ?" avec raisons générées dynamiquement
- **Bouton "Exporter Excel"** (vert, en-tête droite) : génère `export_biens.xlsx` via `GET /export/excel?ids=...`, avec spinner + message succès/erreur 3s

### `MapPage` — `/carte`
Carte interactive plein-écran avec :
- **Markers colorés** : 🔵 Vente · 🟦 Location · 🟣 Autre
- **Popup au clic** : titre, adresse, prix, surface, nb pièces, prix/m², bouton "Voir le détail"
- **Clustering** (toggle) : regroupement des markers via `react-leaflet-cluster`
- **Heatmap prix/m²** (toggle) : couche `leaflet.heat` avec gradient vert→rouge normalisé sur les valeurs réelles
- **Légende heatmap** : barre dégradée avec prix/m² min et max calculés depuis les données
- **Toggle Satellite** : bascule entre tuile OSM et Esri WorldImagery (vue satellite) via bouton dans la barre de contrôle
- **Panneau de filtres flottant** (overlay top-left, z-index 1000) :
  - Transaction : pills Tous / Vente / Location
  - Type de bien : select dynamique alimenté depuis les données réelles
  - Prix (DH) : deux champs Min — Max
  - Compteur de résultats + bouton "Réinitialiser" conditionnellement visible
  - Badge `(n)` sur le bouton Filtres quand des filtres sont actifs
  - Heatmap + markers + compteur respectent les filtres (`filteredMarkers`)
- **Géolocalisation Nominatim** : géocode les villes avec cache + rate limiting (400ms), barre de progression
- **Jitter angulaire** : disperse les biens d'une même ville pour éviter la superposition
- **FlyToMarker** : zoom automatique si `?bien_id=X` dans l'URL

### `FavorisPage` — `/favoris`
- Liste des biens favoris de la session (identifiés par UUID LocalStorage)
- Ajout/suppression de notes personnelles via PATCH

### `DashboardPage` — `/dashboard`
- Graphiques Recharts : prix moyen par ville (bar chart), distribution des types de biens (pie chart), top villes par rentabilité

---

## Composants clés

### `FiltresBar`
```jsx
<FiltresBar filters={filters} onChange={handleFilterChange} villes={villes} quartiers={quartiers} />
```
- **Quartier dynamique** : select `Tous les quartiers` affiché uniquement si `filters.ville` est défini et que l'API retourne des quartiers pour cette ville
- Icône bleue (`RiMapPin2Line`) + bordure colorée si quartier actif
- Changement de ville → reset automatique du quartier

### `BienCard`
```jsx
<BienCard bien={bien} isFavori={bool} onToggleFavori={fn} isSelected={bool} onToggleCompare={fn} />
```
- Bordure bleue si sélectionné pour comparaison
- Bouton "Comparer" en bas de carte (désactivé si 3 biens déjà sélectionnés)
- Bouton favori (cœur)

### `FloatingChat`
- Icône bulle flottante en bas à droite de toutes les pages (rendu dans `App.jsx`)
- Panel coulissant avec historique de conversation
- Appelle `POST /chat/` avec l'historique des 6 derniers messages
- Indicateur "IMMO-AI réfléchit..." pendant le chargement

### `generateBienPDF`
Rapport PDF 2 pages généré côté client avec `jsPDF` :

**Page 1 — Fiche du bien :**
- Header bleu IMMO-AI + photo (conversion JPEG via canvas pour compatibilité)
- Score IA inline (cercle + barre + badge)
- 6 KPI boxes
- Badges équipements
- Synthèse IA

**Page 2 — Rapport 4 agents IA** (si analyse terminée) :
- Bannière sombre avec score global
- Agent 1 — Qualitative : colonnes points forts/faibles
- Agent 2 — Estimation : tableau 6 lignes avec couleur sur l'écart
- Agent 3 — Rénovation : KPI + tableau travaux
- Agent 4 — Rentabilité : 4 KPI colorés + tableau scénarios
- Quartier : score + atouts/vigilances

Fonctions utilitaires internes : `checkY` (saut de page auto), `agentHdr` (header numéroté coloré), `dataTable` (tableau dark header + lignes alternées).

---

## Fonctionnalités

| Fonctionnalité | Description |
|---|---|
| **Filtre quartier dynamique** | Sélection ville → suggestions quartiers depuis `/biens/quartiers` |
| **Comparateur** | Sélection 2-3 biens, comparaison côte-à-côte, meilleur choix automatique |
| **Export Excel** | Téléchargement `.xlsx` (14 colonnes, styles openpyxl) depuis ComparePage ou barre sticky |
| **Export PDF** | Rapport professionnel 2 pages (fiche + 4 agents IA) |
| **Carte interactive** | Page `/carte` : markers, popups, géolocalisation Nominatim, FlyToMarker |
| **Heatmap prix/m²** | Couche thermique togglable (vert→rouge) avec légende min/max dynamique |
| **Clustering** | Regroupement des markers togglable via react-leaflet-cluster |
| **Vue satellite** | Bascule OSM ↔ Esri WorldImagery en un clic depuis la barre de contrôle |
| **Filtres carte** | Panneau flottant sur la carte : transaction, type de bien, prix min/max — filtre markers + heatmap en temps réel |
| **Chatbot flottant** | Q&A immobilier avec historique, contexte marché réel |
| **Analyse IA** | Pipeline 5 agents déclenché depuis la fiche bien, polling statut |
| **Favoris** | Ajout/retrait avec note personnelle, persistance session UUID |
| **Bonnes affaires** | Filtre biens sous-évalués (≥15% sous la moyenne) |
| **Mini-carte** | Leaflet avec marker GPS sur chaque fiche bien |
| **Skeletons** | États de chargement sur toutes les listes |
| **Recherche vocale** | Bouton micro dans la barre de recherche (Web Speech API, français) - s'affiche toujours avec message d'erreur si non supporté |
| **Blocs rétractables** | Les graphiques du DashboardPage sont repliés par défaut avec bouton "Voir plus/Voir moins" |

---

## Mises à jour récentes

### 09/05/2026
- **Rollback complet JWT** : Suppression de toute l'authentification frontend (AuthContext, authService, LoginPage, RegisterPage, ProtectedRoute, interceptors Axios)
- **Correction bouton micro** : Le bouton de recherche vocale apparaît maintenant même si le navigateur ne supporte pas l'API Web Speech (avec message d'erreur explicite)
- **Blocs rétractables Dashboard** : Ajout de la fonctionnalité `collapsible` sur `AnalyseBlock` avec props `collapsible` et `defaultExpanded`. Tous les graphiques du DashboardPage sont maintenant repliés par défaut pour réduire la longueur de la page. L'utilisateur peut cliquer sur "Voir plus" pour développer chaque bloc.

---

## Communication avec le backend

Toutes les fonctions API sont centralisées dans `src/services/api.js` :

```js
// Biens
getBiens(params)             // GET /biens/ — liste paginée avec filtres
getBien(id)                  // GET /biens/:id
searchBiens(q)               // GET /biens/search?q=
getBonnesAffaires()          // GET /biens/bonnes-affaires
getVilles()                  // GET /biens/villes
getQuartiers(ville)          // GET /biens/quartiers?ville=X

// Analyses
lancerAnalyse(bien_id)       // POST /analyses/
getAnalyse(id)               // GET /analyses/:id
getAnalyseStatus(id)         // GET /analyses/:id/status (polling)
getAnalyseBien(bien_id)      // GET /analyses/bien/:id

// Favoris
getFavoris()                 // GET /favoris/
addFavori(bien_id)           // POST /favoris/:id
removeFavori(bien_id)        // DELETE /favoris/:id
updateNoteFavori(id, note)   // PATCH /favoris/:id/note

// Chat
sendChatMessage(msg, hist)   // POST /chat/

// Comparateur
comparerBiens(ids[])         // POST /comparer/

// Recherche sémantique
searchSemantic(q, params)    // GET /biens/semantic?q=...  → { query, total_indexed, resultats[] }
getSemanticStatus()          // GET /biens/semantic/status  → { status, nb_indexed }

// Export Excel
exportExcelBiens(ids[])      // GET /export/excel?ids=1,2,3  → blob
downloadExcelBiens(ids[])    // helper : appel API + déclenchement téléchargement navigateur

// Stats
getStatsMarche()             // GET /stats/marche
```

**Header automatique :** chaque requête inclut `X-Session-ID: <uuid>` (initialisé dans `main.jsx` et stocké dans LocalStorage) pour l'isolation des favoris par session.

---

## Variables d'environnement

Créez un fichier `.env.local` à la racine de `frontend/` :

```env
# URL du backend FastAPI (défaut : /api → proxy Vite)
VITE_API_URL=http://localhost:8000/api
```

> Sans ce fichier, Axios utilise `/api` comme base URL — configurez un proxy Vite si nécessaire dans `vite.config.js`.

---

## Licence

MIT — Projet IMMO-AI.
