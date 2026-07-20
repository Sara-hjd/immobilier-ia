# IMMO-AI — Backend

> Plateforme d'analyse immobilière intelligente pour le marché **marocain** par pipeline multi-agents IA.  
> Stack : **FastAPI · SQLAlchemy 2.0 async · PostgreSQL · Groq LLM (llama-3.3-70b-versatile) · BeautifulSoup**

---

## Table des matières

1. [Prérequis et Installation](#prérequis-et-installation)
2. [Configuration](#configuration)
3. [Endpoints API](#endpoints-api)
4. [Scraping mubawab.ma](#scraping)
5. [Pipeline Multi-Agents IA](#pipeline-multi-agents-ia)
6. [Agents IA — Détail](#agents-ia--détail)
7. [Prompts LLM — Détail complet](#prompts-llm--détail-complet)
8. [Agent Chat IA](#agent-chat-ia)
9. [Statistiques marché (`/stats`)](#statistiques-marché-stats)
10. [Bonnes Affaires (`/biens/bonnes-affaires`)](#bonnes-affaires-biensbonnes-affaires)
11. [Favoris (`/favoris`)](#favoris-favoris)
12. [Export Excel (`/export`)](#export-excel-export)
13. [Recherche Sémantique (`/biens/semantic`)](#recherche-sémantique-bienssemantic)
14. [Modèles de données](#modèles-de-données)
14. [Migrations Alembic](#migrations-alembic)
15. [Scripts utilitaires](#scripts-utilitaires)
16. [Architecture](#architecture)

---

## Pipeline Multi-Agents IA

Le pipeline est déclenché en arrière-plan via `POST /analyses/`. Il exécute **5 agents** en séquence, chaque agent recevant le contexte du précédent.

```
POST /analyses/  { "bien_id": 42 }
         │
         ▼  (tâche de fond — HTTP 202 retourné immédiatement)
 OrchestreurAnalyse
         │
         ├─ 1/5 AgentAnalyse      ──► stats marché réelles (SQL)
         │                             + score qualité, alertes, conformité
         │                             + indice_tension_marche, comparaison_marche
         │
         ├─ 2/5 AgentEstimation   ──► biens comparables SQL (surface ±30%)
         │                             + fourchette prix estimée
         │                             + nb_biens_comparables, position_marche
         │
         ├─ 3/5 AgentRenovation   ──► travaux détectés, coût min/max, ROI
         │
         ├─ 4/5 AgentRentabilite  ──► 3 scénarios (pessimiste/réaliste/optimiste)
         │                             + comparaison_villes (rendement moyen/ville)
         │
         └─ 5/5 AgentQuartier     ──► score quartier, proximité services,
                                       potentiel valorisation, qualité de vie
                   │
                   ▼
         Score global 0-10 (pondéré 5 agents)
         Recommandation : acheter | négocier | surveiller | éviter
         Synthèse textuelle
         Sauvegarde PostgreSQL
```

### Pondération du score global

| Agent | Critère | Poids |
|---|---|---|
| AgentAnalyse | `score_qualite` (0-10) | **28%** |
| AgentEstimation | `fiabilite × 10` | **17%** |
| AgentRenovation | `roi_travaux_pct / 10` | **10%** |
| AgentRentabilite | `rendement_net_pct × 1.5` | **25%** |
| AgentQuartier | `score_quartier` (0-10) | **20%** |

---

## Agents IA — Détail

### Agent 1 — `AgentAnalyse`

**Fichier :** `app/agents/agent_analyse.py`

**Rôle :** Analyse qualitative du bien — points forts/faibles, conformité de l'annonce, alertes.

**Enrichissement SQL (avant appel LLM) :**
- Requête sur `biens` : `AVG(prix)`, `PERCENTILE_CONT(0.5)` (médiane PostgreSQL), `AVG(prix_m2)`, `MIN(prix)`, `MAX(prix)`
- Filtre : même ville (ILIKE premier mot) + même `type_bien` + même `type_transaction`
- Injecté dans le prompt comme section `STATISTIQUES RÉELLES`

**JSON retourné :**
```json
{
  "points_forts": ["Vue dégagée", "Quartier calme"],
  "points_faibles": ["Pas d'ascenseur", "Année de construction ancienne"],
  "conformite_annonce": "conforme",
  "alertes": ["Prix légèrement au-dessus du marché"],
  "score_qualite": 7.2,
  "indice_tension_marche": 6.4,
  "comparaison_marche": "Ce bien est 8.3% au-dessus de la moyenne du marché de Casablanca (1,850,000 DH en moyenne).",
  "resume": "Appartement de bonne qualité dans un quartier recherché..."
}
```

**Champs déterministes (calculés côté Python, non LLM) :**
- `indice_tension_marche` : `> 500 annonces → 8-10` | `200-500 → 5-7` | `< 200 → 0-4`
- `comparaison_marche` : écart `±X%` vs `prix_moyen` des comparables

---

### Agent 2 — `AgentEstimation`

**Fichier :** `app/agents/agent_estimation.py`

**Rôle :** Estimation de la valeur marchande — fourchette de prix, écart annonce/estimation, tendance marché.

**Enrichissement SQL (avant appel LLM) — 2 passes :**
1. **Passe 1** : même ville + même type + **surface ±30%** → si `< 3` biens trouvés :
2. **Passe 2** : toute la ville, sans filtre surface (élargissement automatique)

**JSON retourné :**
```json
{
  "prix_estime": 1750000,
  "fourchette_basse": 1600000,
  "fourchette_haute": 1900000,
  "prix_m2_estime": 18500,
  "ecart_annonce_pct": -5.7,
  "tendance_marche": "hausse",
  "methode": "Comparaison par biens similaires en base + connaissance marché",
  "fiabilite": 0.78,
  "nb_biens_comparables": 14,
  "position_marche": "dans la moyenne",
  "resume": "Bien correctement valorisé dans ce secteur..."
}
```

**Champs déterministes :**
- `nb_biens_comparables` : nombre réel de biens SQL utilisés
- `position_marche` : `ecart < -10%` → `sous-évalué` | `-10% à +10%` → `dans la moyenne` | `> +10%` → `sur-évalué`

---

### Agent 3 — `AgentRenovation`

**Fichier :** `app/agents/agent_renovation.py`

**Rôle :** Détection des travaux nécessaires, estimation des coûts, ROI rénovation.

**JSON retourné :**
```json
{
  "travaux_urgents": ["Ravalement façade", "Mise aux normes électrique"],
  "travaux_optionnels": ["Cuisine moderne", "Double vitrage"],
  "cout_estime_min": 50000,
  "cout_estime_max": 120000,
  "roi_travaux_pct": 35,
  "gain_valeur_estime": 200000,
  "duree_travaux_semaines": 8,
  "resume": "Travaux de rénovation modérés nécessaires..."
}
```

---

### Agent 4 — `AgentRentabilite`

**Fichier :** `app/agents/agent_rentabilite.py`

**Rôle :** Calcul complet de la rentabilité locative en contexte marocain — **3 scénarios** en un seul appel LLM.

**Hypothèses marocaines :**
- Apport 20%, crédit 5.5% sur 20 ans
- Frais acquisition CRI + notaire ≈ 6%
- Vacance locative 5-8% selon ville
- IR revenus fonciers Maroc (régime réel ou forfait 40%)

**Enrichissement SQL :**
- `comparaison_villes` : rendement net moyen par ville depuis les analyses `terminées` existantes
  ```sql
  SELECT SPLIT_PART(b.ville, ',', 1), AVG((a.resultat_rentabilite->>'rendement_net_pct')::float)
  FROM analyses a JOIN biens b ON a.bien_id = b.id
  WHERE a.statut = 'terminé' GROUP BY 1
  ```

**JSON retourné :**
```json
{
  "loyer_estime": 8500,
  "rendement_brut_pct": 5.83,
  "rendement_net_pct": 3.9,
  "cashflow_mensuel": 320,
  "cashflow_annuel": 3840,
  "tri_5ans": 4.8,
  "duree_remboursement_ans": 18,
  "vacance_locative_pct": 5.0,
  "charges_annuelles_estimees": 12000,
  "fiscalite_recommandee": "forfait 40% IR",
  "verdict": "moyen",
  "resume": "Rentabilité correcte pour le marché casablancais...",
  "scenarios": {
    "pessimiste": {
      "loyer_estime": 7225, "rendement_brut_pct": 4.95, "rendement_net_pct": 2.8,
      "cashflow_mensuel": -180, "cashflow_annuel": -2160, "verdict": "mauvais"
    },
    "realiste": {
      "loyer_estime": 8500, "rendement_brut_pct": 5.83, "rendement_net_pct": 3.9,
      "cashflow_mensuel": 320, "cashflow_annuel": 3840, "verdict": "moyen"
    },
    "optimiste": {
      "loyer_estime": 9350, "rendement_brut_pct": 6.41, "rendement_net_pct": 5.1,
      "cashflow_mensuel": 780, "cashflow_annuel": 9360, "verdict": "bon"
    }
  },
  "comparaison_villes": {
    "casablanca": 4.2, "rabat": 3.8, "marrakech": 5.1, "tanger": 4.6
  }
}
```

**Hypothèses scénarios :**
| Scénario | Loyer | Vacance | Charges |
|---|---|---|---|
| Pessimiste | -15% | 15% | +10% |
| Réaliste | base | 5-8% | base |
| Optimiste | +10% | 3% | inchangées |

---

### Agent 5 — `AgentQuartier`

**Fichier :** `app/agents/agent_quartier.py`

**Rôle :** Évaluation qualitative du quartier — accessibilité, qualité de vie, sécurité, potentiel de valorisation.

**JSON retourné :**
```json
{
  "score_quartier": 7.5,
  "proximite_services": {
    "transports": 8,
    "ecoles": 7,
    "commerces": 9,
    "hopitaux": 6
  },
  "qualite_vie": 7,
  "securite_estimee": 7,
  "potentiel_valorisation": "fort",
  "points_attention": ["Bruit en journée", "Stationnement difficile"],
  "points_positifs": ["Proche tramway", "Nombreux commerces", "Quartier en développement"],
  "resume_quartier": "Quartier dynamique de Casablanca en pleine mutation..."
}
```

**Validation Python (déterministe) :**
- Si `score_quartier` invalide ou hors `[0-10]` → recalcul automatique = moyenne des 6 sous-scores
- `potentiel_valorisation` forcé à `"moyen"` si valeur LLM invalide

---

### `OrchestreurAnalyse`

**Fichier :** `app/agents/orchestrateur.py`

- Ouvre sa propre session DB (indépendante de la requête HTTP)
- Commit progressif après chaque agent (résilience)
- Passe le contexte entre agents (résumé de chaque résultat → contexte du suivant)
- Gestion d'erreur globale avec `analyse.statut = "erreur"` + message

**Passage de session `db` :**
| Agent | db passé |
|---|---|
| AgentAnalyse | ✅ `db=self.db` — stats marché |
| AgentEstimation | ✅ `db=self.db` — biens comparables |
| AgentRenovation | ❌ pas de requête DB |
| AgentRentabilite | ✅ `db=self.db` — comparaison villes |
| AgentQuartier | ❌ pas de requête DB |

---

## Modèles de données

### `Bien` — table `biens`

| Colonne | Type | Description |
|---|---|---|
| `id` | Integer PK | |
| `titre` | String(500) | Titre de l'annonce |
| `type_bien` | String(50) | `appartement`, `villa`, `bureau`, `terrain`... |
| `type_transaction` | String(20) | `vente` ou `location` |
| `ville` | String(200) | Ville + quartier normalisé |
| `prix` | Float | Prix en DH |
| `surface` | Float | Surface en m² |
| `prix_m2` | Float | Prix/m² calculé (vente uniquement) |
| `nb_pieces` | Integer | |
| `nb_chambres` | Integer | |
| `nb_sdb` | Integer | |
| `etage` | Integer | |
| `annee_construction` | Integer | |
| `ascenseur` | Boolean | |
| `parking` | Boolean | |
| `balcon` | Boolean | |
| `terrasse` | Boolean | |
| `jardin` | Boolean | |
| `meuble` | Boolean | |
| `source` | String(100) | `mubawab` |
| `url_source` | String(1000) | URL de l'annonce originale |
| `photo_principale` | String(1000) | URL CDN de la photo de couverture |
| `photos` | JSON | `["https://...", "https://..."]` — galerie complète |
| `date_import` | DateTime | Date d'insertion |

### `Analyse` — table `analyses`

| Colonne | Type | Description |
|---|---|---|
| `id` | Integer PK | |
| `bien_id` | Integer FK | → `biens.id` CASCADE DELETE |
| `resultat_analyse` | JSON | Sortie AgentAnalyse |
| `resultat_estimation` | JSON | Sortie AgentEstimation |
| `resultat_renovation` | JSON | Sortie AgentRenovation |
| `resultat_rentabilite` | JSON | Sortie AgentRentabilite (incl. `scenarios` + `comparaison_villes`) |
| `resultat_quartier` | JSON | Sortie AgentQuartier |
| `synthese` | Text | Synthèse textuelle finale |
| `score_global` | Float | Score 0-10 pondéré 5 agents |
| `recommandation` | String(50) | `acheter` / `négocier` / `surveiller` / `éviter` |
| `statut` | String(50) | `en_attente` → `en_cours` → `terminé` / `erreur` |
| `erreur` | Text | Message d'erreur si échec |
| `date_creation` | DateTime | |
| `date_maj` | DateTime | Auto-updated |

### Schéma Pydantic `AnalyseRead`

Champ spécial `scenarios` : extrait automatiquement de `resultat_rentabilite["scenarios"]` via `@model_validator(mode="after")` — accès direct frontend sans parsing supplémentaire.

---

## Scraping

### Import depuis mubawab.ma

```bash
# Test sans insertion (dry-run)
python scripts/import_mubawab.py --villes casablanca --pages 2 --dry-run

# Importer une ville
python scripts/import_mubawab.py --villes casablanca --pages 5

# Importer plusieurs villes
python scripts/import_mubawab.py --villes casablanca,rabat,marrakech --pages 5

# Import complet — 30 villes, vente + location (~2-3h)
python scripts/import_mubawab.py --pages 10

# Seulement les ventes, sans pages de détail (plus rapide)
python scripts/import_mubawab.py --transactions vente --sans-details --pages 15
```

**Options disponibles :**
```
--villes        Slugs des villes séparés par virgule (ex: casablanca,rabat)
--transactions  vente,location  (défaut: les deux)
--pages N       Pages max par combinaison ville+transaction (défaut: 5)
--sans-details  Ne pas charger les pages de détail (plus rapide)
--dry-run       Scrape sans insérer en base
```

**Logs :** `logs/mubawab_YYYY-MM-DD.log` (rotation quotidienne, 14 jours)

### Photos scrappées

Le scraper extrait automatiquement les photos depuis :
- **Cards listing** : attribut `img[data-lazy]` dans chaque annonce
- **Page de détail** : sélecteurs `.adSlider img`, `.photoMask img`, `img[data-src]`

Stockées en base :
- `photo_principale` = première URL (vignette frontend)
- `photos` = tableau JSON de toutes les URLs (galerie)

### Nettoyeur de données (`nettoyeur.py`)

Validation des prix selon le type de transaction :

| Type | Prix minimum | Prix maximum |
|---|---|---|
| `vente` | 50 000 DH | 200 000 000 DH |
| `location` | 300 DH/mois | 200 000 000 DH |

- `prix_m2` calculé uniquement pour les `vente` (non pertinent pour les loyers)
- Normalisation ville : mapping slug → nom officiel (30 villes marocaines)
- Normalisation type de bien : 15 types reconnus

---

## Endpoints API

### 🏠 Biens — `/biens`

| Méthode | Endpoint | Description |
|---|---|---|
| `GET` | `/biens/` | Liste paginée avec filtres |
| `GET` | `/biens/villes` | Liste des villes disponibles (≥ 5 annonces, triées) |
| `GET` | `/biens/quartiers?ville=X` | Quartiers disponibles pour une ville (extraits du champ `ville`) |
| `GET` | `/biens/stats` | Statistiques globales |
| `GET` | `/biens/search?q=...` | Recherche fulltext |
| `GET` | `/biens/bonnes-affaires` | Détection des biens sous-évalués (CTE SQL) |
| `GET` | `/biens/{id}` | Détail d'un bien |
| `POST` | `/biens/import` | Import bulk de biens |

**Paramètres de filtrage (`GET /biens/`) :**
```
ville            → filtre ILIKE (ex: "Casablanca" ou "Casablanca Aïn Sebaâ" pour un quartier précis)
type_bien, type_transaction
prix_min, prix_max, surface_min, surface_max
nb_pieces_min, nb_pieces_max
page (défaut: 1), limit (défaut: 20, max: 100)
```

**`GET /biens/quartiers?ville=Casablanca` :**
```json
["Aïn Chock", "Aïn Sebaâ", "Anfa", "Bourgogne", "CIL", "Gauthier", "Hay Hassani", "Maarif", ...]
```
Les quartiers sont extraits dynamiquement depuis le champ `ville` en base (ex: `"Casablanca Maarif"` → `"Maarif"`). Seuls les quartiers ayant ≥ 2 annonces sont retournés. Le frontend utilise cet endpoint pour suggérer automatiquement les quartiers dès qu'une ville est sélectionnée dans les filtres.

---

### 🤖 Analyses — `/analyses`

| Méthode | Endpoint | Description |
|---|---|---|
| `POST` | `/analyses/` | Lancer une analyse IA (async, HTTP 202) |
| `GET` | `/analyses/{id}` | Résultat complet (5 agents + synthèse) |
| `GET` | `/analyses/{id}/status` | Statut léger (polling) |
| `GET` | `/analyses/bien/{bien_id}` | Historique d'un bien |
| `GET` | `/analyses/historique/` | Historique global |

**Lancer une analyse :**
```bash
POST /analyses/
Content-Type: application/json

{ "bien_id": 42 }
```

**Réponse immédiate (202) :**
```json
{ "id": 7, "statut": "en_attente", "score_global": null }
```

**Polling jusqu'à terminaison :**
```bash
GET /analyses/7/status
# → { "statut": "en_cours", ... }
# → { "statut": "terminé", "score_global": 7.2, "recommandation": "acheter" }
```

**Résultat complet `GET /analyses/7` :**
```json
{
  "id": 7,
  "bien_id": 42,
  "statut": "terminé",
  "score_global": 7.2,
  "recommandation": "acheter",
  "synthese": "Appartement 95m² à Casablanca affiché à 1,750,000 DH. Prix cohérent avec l'estimation. Peu ou pas de travaux identifiés. Rentabilité nette 3.9% (cashflow +320 DH/mois). Quartier : score 7.5/10, potentiel fort. Score global IMMO-AI : 7.2/10.",
  "resultat_analyse": { "score_qualite": 7.2, "indice_tension_marche": 6.4, ... },
  "resultat_estimation": { "prix_estime": 1750000, "nb_biens_comparables": 14, "position_marche": "dans la moyenne", ... },
  "resultat_renovation": { "cout_estime_max": 45000, "roi_travaux_pct": 28, ... },
  "resultat_rentabilite": { "rendement_net_pct": 3.9, "verdict": "moyen", "scenarios": {...}, "comparaison_villes": {...} },
  "resultat_quartier": { "score_quartier": 7.5, "potentiel_valorisation": "fort", ... },
  "scenarios": {
    "pessimiste": { "cashflow_mensuel": -180, "verdict": "mauvais" },
    "realiste":   { "cashflow_mensuel": 320,  "verdict": "moyen" },
    "optimiste":  { "cashflow_mensuel": 780,  "verdict": "bon" }
  }
}
```

---

### 📊 Statistiques — `/stats`

| Méthode | Endpoint | Description |
|---|---|---|
| `GET` | `/stats/marche` | 8 agrégats marché en une seule réponse (cache 10 min) |

---

### 💬 Chat IA — `/chat`

| Méthode | Endpoint | Description |
|---|---|---|
| `POST` | `/chat/` | Question à IMMO-AI Assistant (contexte marché réel injecté) |

```bash
POST /chat/
Content-Type: application/json

{
  "message": "Quel est le rendement moyen à Marrakech ?",
  "historique": [
    {"role": "user", "content": "Bonjour"},
    {"role": "assistant", "content": "Bonjour, comment puis-je vous aider ?"}
  ]
}
# → { "reponse": "À Marrakech, le rendement net moyen est de 5.1%...", "timestamp": "2026-05-03T04:42:00" }
```

---

### ❤️ Favoris — `/favoris`

**Header requis sur toutes les routes :** `X-Session-ID: <uuid-frontend>`

| Méthode | Endpoint | Status | Description |
|---|---|---|---|
| `GET` | `/favoris/` | 200 | Liste des favoris de la session (avec bien complet) |
| `POST` | `/favoris/{bien_id}` | 201 / 409 | Ajouter un favori |
| `DELETE` | `/favoris/{bien_id}` | 204 / 404 | Retirer un favori |
| `GET` | `/favoris/{bien_id}/check` | 200 | `{"est_favori": bool}` — bouton cœur React |
| `PATCH` | `/favoris/{bien_id}/note` | 200 / 404 | Modifier la note personnelle |

```bash
# Ajouter
POST /favoris/42
X-Session-ID: 550e8400-e29b-41d4-a716-446655440000
# → 201 { "id": 1, "bien_id": 42, "bien": {...}, "date_ajout": "...", "note_personnelle": null }

# Vérifier (bouton cœur)
GET /favoris/42/check
X-Session-ID: 550e8400-e29b-41d4-a716-446655440000
# → { "est_favori": true }

# Modifier la note
PATCH /favoris/42/note
X-Session-ID: 550e8400-e29b-41d4-a716-446655440000
{ "note": "Très bon rapport qualité/prix, prévoir visite" }
```

---

### ⚖️ Comparateur — `/comparer`

```bash
POST /comparer/
Content-Type: application/json

{ "bien_ids": [1, 5, 12] }
```

---

### 📥 Export Excel — `/export`

| Méthode | Endpoint | Description |
|---|---|---|
| `GET` | `/export/excel?ids=1,2,3` | Téléchargement d'un fichier `.xlsx` pour les biens sélectionnés |

**Paramètres :**
```
ids  → chaîne d'IDs séparés par virgule (ex: "1,5,12") — max 50
```

**Réponse :** `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`  
En-tête : `Content-Disposition: attachment; filename="export_biens.xlsx"`

**Colonnes du fichier :**

| # | Colonne | Source | Format |
|---|---|---|---|
| 1 | ID | `bien.id` | entier |
| 2 | Titre | `bien.titre` | texte |
| 3 | Ville | `bien.ville` | texte |
| 4 | Type de bien | `bien.type_bien` | texte |
| 5 | Transaction | `bien.type_transaction` | texte |
| 6 | Prix (DH) | `bien.prix` | `#,##0` |
| 7 | Surface (m²) | `bien.surface` | `0.0` |
| 8 | Prix/m² (DH) | `bien.prix_m2` | `#,##0` |
| 9 | Pièces | `bien.nb_pieces` | entier |
| 10 | Chambres | `bien.nb_chambres` | entier |
| 11 | Parking | `bien.parking` | Oui/Non |
| 12 | Balcon | `bien.balcon` | Oui/Non |
| 13 | Terrasse | `bien.terrasse` | Oui/Non |
| 14 | Meublé | `bien.meuble` | Oui/Non |

**Styles openpyxl :**
- En-tête : fond bleu `#2D3A8C`, texte blanc gras
- Lignes alternées : fond `#EEF2FF`
- Bordures fines sur toutes les cellules
- Ligne 1 figée (`freeze_panes = "A2"`)

**Dépendance :** `openpyxl==3.1.5` (installé dans le `.venv`)

```bash
# Exemple
GET /export/excel?ids=1,5,12
# → télécharge export_biens.xlsx (3 biens, 14 colonnes stylées)
```

**Codes d'erreur :**
```
422 — Aucun ID valide ou liste vide
422 — Plus de 50 IDs demandés
404 — Aucun bien trouvé pour ces IDs
```

---

### 🔎 Recherche Sémantique — `/biens/semantic`

| Méthode | Endpoint | Description |
|---|---|---|
| `GET` | `/biens/semantic?q=...` | Recherche par langage naturel (similarité cosinus) |
| `GET` | `/biens/semantic/status` | Statut de l'index (nb biens indexés, prêt ou non) |

**Paramètres `GET /biens/semantic` :**
```
q                → requête texte libre (ex: "studio calme avec parking budget 600k") — obligatoire
top_n            → nb de résultats 1-20 (défaut: 10)
prix_min/max     → filtres prix manuels (DH)
ville            → filtre ville (contient, insensible casse)
type_transaction → "vente" ou "location"
type_bien        → "appartement", "maison", "studio"...
rebuild          → bool, force la reconstruction de l'index (admin)
```

**Extraction automatique du budget :**
La requête est analysée par regex pour détecter un budget :
- `"budget 600k"` → `prix_max=600 000`
- `"budget 1.5M"` → `prix_max=1 500 000`
- `"moins de 800000"` → `prix_max=800 000`

**Architecture :**
```
Démarrage FastAPI
    └→ lifespan _warmup_embeddings() [arrière-plan]
           └→ EmbeddingStore.build(db)
                  └→ SELECT * FROM biens
                  └→ SentenceTransformer.encode(textes, batch_size=64)
                  └→ np.ndarray (N, 384) float32 en mémoire

Requête GET /biens/semantic?q=...
    └→ encode(query) → vecteur 384d
    └→ scores = embeddings @ q_vec  (cosinus = dot product, normalisés)
    └→ argsort(-scores) + filtres prix/ville/type
    └→ top_n résultats avec score_similarité
```

**Modèle :** `all-MiniLM-L6-v2` (22 Mo, 384 dimensions, ~80ms premier encodage)
**Stockage :** En mémoire (numpy), reconstruit au démarrage ou via `?rebuild=true`
**Performance :** <5 ms similarité pour 100 biens, ~50-100 ms encodage query

**Exemple de requête :**
```bash
GET /biens/semantic?q=studio+calme+parking+budget+600k&top_n=5&type_transaction=vente
```

**Exemple de réponse :**
```json
{
  "query": "studio calme avec parking budget 600k",
  "total_indexed": 87,
  "budget_detecte": 600000,
  "nb_resultats": 5,
  "resultats": [
    {
      "score_similarite": 0.8231,
      "bien": {
        "id": 42,
        "titre": "Studio moderne avec parking sécurisé",
        "type_bien": "studio",
        "type_transaction": "vente",
        "ville": "Casablanca Maarif",
        "prix": 580000,
        "surface": 35.0,
        "prix_m2": 16571.0,
        "parking": true,
        "...": "..."
      }
    }
  ]
}
```

**Fichiers :**
- `app/services/embedding_store.py` — singleton `EmbeddingStore`, méthodes `build()` + `search()`
- `app/routers/semantic.py` — router FastAPI avec extraction budget regex

**Dépendances :** `sentence-transformers>=3.0.0`, `numpy>=1.26.0`

---

### 🔍 Health Check

```bash
GET /health
# → { "status": "ok", "api": "ok", "database": "ok", "version": "1.0.0" }
```

---

## Statistiques marché `/stats`

### `GET /stats/marche`

Retourne **8 agrégats** calculés en une seule passe SQL async, avec un **cache mémoire TTL 10 minutes** (recalcul uniquement si le cache a expiré).

| Clé | Requête SQL | Description |
|---|---|---|
| `prix_moyen_par_ville` | `AVG(prix) GROUP BY ville ORDER BY AVG DESC` | Prix moyen par ville |
| `prix_m2_moyen_par_ville` | `AVG(prix_m2) GROUP BY ville` | Prix/m² par ville |
| `distribution_types_bien` | `COUNT(*) GROUP BY type_bien` | Nb annonces par type |
| `top_villes_nb_annonces` | `COUNT(*) GROUP BY ville LIMIT 10` | Top 10 villes volume |
| `repartition_dpe` | `COUNT(*) WHERE dpe IS NOT NULL GROUP BY dpe` | Répartition classes DPE |
| `stats_globales` | `COUNT, AVG(prix), AVG(surface), AVG(prix_m2)` | Totaux nationaux |
| `distribution_prix` | `SUM(CASE WHEN prix < 500000 THEN 1 ELSE 0 END)...` | Tranches de prix |
| `top_villes_rentabilite` | `AVG(resultat_rentabilite->>'rendement_net_pct') JOIN biens LIMIT 5` | Rendement moyen par ville |

**Cache :** résultat stocké en mémoire (`_cache` module-level) avec `time.time()`. Recalcul si `now - ts > 600s`. Loggué par loguru.

---

## Bonnes Affaires `/biens/bonnes-affaires`

### `GET /biens/bonnes-affaires?seuil_pct=15&limit=20`

Détecte les biens dont le `prix_m2` est inférieur d'au moins `seuil_pct`% à la moyenne de leur groupe `(ville, type_bien)`.

**Algorithme SQL — CTE SQLAlchemy 2.0 :**
```sql
WITH stats_groupe AS (
  SELECT ville, type_bien,
         AVG(prix_m2) AS avg_m2,
         COUNT(id)    AS nb_comparables
  FROM biens
  WHERE prix_m2 IS NOT NULL AND ville IS NOT NULL AND type_bien IS NOT NULL
  GROUP BY ville, type_bien
)
SELECT biens.*,
       (prix_m2 - avg_m2) / avg_m2 * 100 AS ecart_marche_pct
FROM biens
JOIN stats_groupe USING (ville, type_bien)
WHERE prix_m2 < avg_m2 * (1 - :seuil/100)
  AND nb_comparables >= 3          -- évite les faux positifs
ORDER BY ecart_marche_pct ASC      -- plus sous-évalué en premier
LIMIT :limit
```

**Réponse :**
```json
{
  "total": 12,
  "seuil_applique_pct": 15.0,
  "biens": [
    { "id": 847, "ville": "Casablanca", "prix": 950000, "prix_m2": 10500,
      "ecart_marche_pct": -22.3, "titre": "...", ... }
  ]
}
```
`ecart_marche_pct` est **toujours négatif** ici (bien moins cher que la moyenne). `-22.3` = 22,3% sous la moyenne.

Schema `BienBonneAffaire` hérite de `BienRead` et ajoute uniquement `ecart_marche_pct: float`.

---

## Favoris `/favoris`

### Modèle `Favori` — table `favoris`

| Colonne | Type | Détail |
|---|---|---|
| `id` | Integer PK | autoincrement |
| `bien_id` | Integer FK | → `biens.id` CASCADE DELETE |
| `session_id` | String(100) | UUID anonyme frontend |
| `note_personnelle` | Text nullable | commentaire libre |
| `date_ajout` | DateTime | `server_default=func.now()` |

**Contraintes :** `Index(session_id)` + `UniqueConstraint(session_id, bien_id)` → un même bien ne peut être ajouté qu'une seule fois par session.

### Flux complet frontend

```
Page listing
  └─ GET /favoris/{bien_id}/check → bouton cœur (🤍 / ❤️)

Clic sur ❤️
  └─ POST /favoris/{bien_id}  → 201 créé | 409 déjà présent

Page mes favoris
  └─ GET /favoris/ → liste avec bien.titre, bien.prix, bien.photo_principale...

Ajout note
  └─ PATCH /favoris/{bien_id}/note { "note": "..." }

Retrait favori
  └─ DELETE /favoris/{bien_id} → 204
```

### CRUD

| Fonction | Comportement |
|---|---|
| `add_favori(db, data)` | Insert + `selectinload(bien)` — `IntegrityError` → HTTP 409 |
| `remove_favori(db, bien_id, session_id)` | Delete — retourne `bool` |
| `get_favoris(db, session_id)` | `selectinload(bien)` triés `date_ajout DESC` |
| `is_favori(db, bien_id, session_id)` | `SELECT id` léger — retourne `bool` |
| `update_note_favori(db, ...)` | Update + rechargement avec bien |

---

## Prompts LLM — Détail complet

Tous les agents utilisent **`_call_groq(system_prompt, user_prompt, temperature, max_tokens)`** depuis `BaseAgent`. Le LLM est `llama-3.3-70b-versatile` (Groq). Retry ×2 sur timeout/rate-limit.

---

### 🔍 AgentAnalyse — Prompt

**Temperature :** 0.2 | **Max tokens :** 1024

**System prompt :**
```
Tu es un expert en analyse immobilière française et marocaine. Tu analyses
des annonces immobilières avec rigueur. Tu identifies les points forts, les
faibles, les incohérences. Tu réponds UNIQUEMENT en JSON valide.
```

**User prompt (variables injectées) :**
```
ANNONCE À ANALYSER :
- Titre : {titre}
- Type : {type_bien} | Transaction : {type_transaction}
- Ville : {ville} | Prix : {prix} DH | Surface : {surface} m²
- Prix/m² annoncé : {prix_m2} DH/m²
- Pièces : {nb_pieces} | Équipements : ascenseur={ascenseur}, parking={parking}...
- Description : {description}

STATISTIQUES RÉELLES DU MARCHÉ (données SQL en temps réel) :
{stats_comparables}
  → AVG(prix), médiane, AVG(prix_m2), MIN, MAX, nb_biens

Retourne ce JSON :
{ "points_forts": [...], "points_faibles": [...],
  "conformite_annonce": "conforme|suspect|trompeur",
  "alertes": [...], "score_qualite": float,
  "resume": string }
```

**Champs déterministes (calculés Python, pas LLM) :**
- `indice_tension_marche` : `nb > 500 → 8-10` | `200-500 → 5-7` | `< 200 → 0-4`
- `comparaison_marche` : `"Ce bien est X% au-dessus/dessous de la moyenne de {ville}"`

---

### 💰 AgentEstimation — Prompt

**Temperature :** 0.2 | **Max tokens :** 1024

**Enrichissement SQL avant prompt — 2 passes :**
1. `WHERE ville ILIKE '%{ville}%' AND type_bien = '{type}' AND surface BETWEEN {s*0.7} AND {s*1.3}`
2. Si `< 3` résultats → `WHERE ville ILIKE '%{ville}%'` seulement

**Variables injectées dans le prompt :**
```
COMPARABLES EN BASE ({nb_biens} biens) :
  Prix moyen : {avg_prix} DH | Médiane : {median_prix} DH
  Prix/m² moyen : {avg_m2} DH/m² | Fourchette : {min_prix}–{max_prix} DH
```

**JSON demandé :**
```json
{ "prix_estime": int, "fourchette_basse": int, "fourchette_haute": int,
  "prix_m2_estime": int, "ecart_annonce_pct": float,
  "tendance_marche": "hausse|stable|baisse",
  "methode": string, "fiabilite": float (0-1), "resume": string }
```

**Champs déterministes :**
- `nb_biens_comparables` : entier réel issu du SQL
- `position_marche` : `ecart < -10%` → `sous-évalué` | `±10%` → `dans la moyenne` | `> +10%` → `sur-évalué`

---

### 🔨 AgentRenovation — Prompt

**Temperature :** 0.3 | **Max tokens :** 1024

**System prompt :**
```
Tu es un expert en rénovation immobilière marocaine. Tu estimes les travaux
nécessaires, leurs coûts en DH (main d'œuvre + matériaux marocains), et le
gain de valeur potentiel. Tu réponds UNIQUEMENT en JSON.
```

**User prompt injecte :** titre, description, surface, année construction, équipements détectés + contexte de AgentEstimation (tendance marché, écart prix).

**JSON demandé :**
```json
{ "travaux_urgents": [...], "travaux_optionnels": [...],
  "cout_estime_min": int, "cout_estime_max": int,
  "roi_travaux_pct": float, "gain_valeur_estime": int,
  "duree_travaux_semaines": int, "resume": string }
```

---

### 📈 AgentRentabilite — Prompt

**Temperature :** 0.2 | **Max tokens :** 2000 (augmenté pour les 3 scénarios)

**Enrichissement SQL :**
```sql
SELECT SPLIT_PART(b.ville,',',1),
       AVG((a.resultat_rentabilite->>'rendement_net_pct')::float)
FROM analyses a JOIN biens b ON a.bien_id = b.id
WHERE a.statut = 'terminé' GROUP BY 1
```
Injecté comme `{comparaison_villes_txt}` dans le prompt.

**Hypothèses injectées :** apport 20%, crédit 5.5%/20 ans, frais acquisition ≈6%, IR Maroc régime réel ou forfait 40%.

**3 scénarios demandés en un seul appel :**

| Scénario | Loyer | Vacance | Charges |
|---|---|---|---|
| `pessimiste` | −15% | 15% | +10% |
| `realiste` | base | 5–8% | base |
| `optimiste` | +10% | 3% | inchangées |

**JSON demandé (extrait) :**
```json
{
  "loyer_estime": 8500, "rendement_brut_pct": 5.83,
  "rendement_net_pct": 3.9, "cashflow_mensuel": 320,
  "fiscalite_recommandee": "forfait 40% IR", "verdict": "moyen",
  "scenarios": {
    "pessimiste": { "loyer_estime": 7225, "rendement_net_pct": 2.8, "cashflow_mensuel": -180, "verdict": "mauvais" },
    "realiste":   { "loyer_estime": 8500, "rendement_net_pct": 3.9, "cashflow_mensuel": 320,  "verdict": "moyen" },
    "optimiste":  { "loyer_estime": 9350, "rendement_net_pct": 5.1, "cashflow_mensuel": 780,  "verdict": "bon" }
  },
  "comparaison_villes": { "casablanca": 4.2, "marrakech": 5.1 }
}
```

**Normalisation Python post-LLM :** `_normaliser_scenarios()` vérifie les types et valeurs de chaque scénario. `score_quartier` recalculé si hors `[0-10]`.

---

### 🏙️ AgentQuartier — Prompt

**Temperature :** 0.2 | **Max tokens :** 1024

**System prompt :**
```
Tu es un expert en géographie urbaine et marché immobilier marocain.
Tu connais précisément les quartiers de toutes les villes du Maroc :
Casablanca (Anfa, Ain Diab, Hay Riad, Maarif...), Rabat (Agdal, Souissi...),
Marrakech (Guéliz, Hivernage, Palmeraie...), Tanger, Fès, Agadir...
Tu réponds UNIQUEMENT en JSON valide.
```

**User prompt injecte :** `ville/quartier`, `type_bien`, `prix`, `surface`, `prix_m2`.

**JSON demandé :**
```json
{ "score_quartier": float (0-10),
  "proximite_services": { "transports": int, "ecoles": int, "commerces": int, "hopitaux": int },
  "qualite_vie": int, "securite_estimee": int,
  "potentiel_valorisation": "fort|moyen|faible",
  "points_attention": [...], "points_positifs": [...],
  "resume_quartier": string }
```

**Validation Python :** si `score_quartier` invalide ou hors `[0, 10]` → recalcul automatique = `AVG(transports, ecoles, commerces, hopitaux, qualite_vie, securite_estimee)`.

---

## Agent Chat IA

### `AgentChat` — `app/agents/agent_chat.py`

**Temperature :** 0.4 | **Max tokens :** 800  
**Méthode :** `repondre(message, contexte_marche)` → retourne du **texte brut** (pas de JSON)

**System prompt (template) :**
```
Tu es IMMO-AI Assistant, un expert en immobilier marocain.
Tu travailles pour la plateforme IMMO-AI qui analyse les biens au Maroc.

Tu as accès aux données réelles et actualisées du marché marocain :

📊 STATISTIQUES GLOBALES DU MARCHÉ :
  • Total annonces en base : {total_biens} biens
  • Prix moyen national : {prix_moyen_global} DH
  • Surface moyenne : {surface_moyenne} m²
  • Prix/m² moyen : {prix_m2_moyen} DH/m²

🏙️ PRIX MOYEN PAR VILLE (top 8) :
  • Casablanca : 1 850 000 DH
  • Rabat : 1 200 000 DH  ...

💰 TOP VILLES PAR RENTABILITÉ LOCATIVE NETTE :
  • Marrakech : 5.1% net moyen (12 analyses)
  ...

RÈGLES ABSOLUES :
1. Réponds TOUJOURS en français.
2. Utilise les chiffres ci-dessus dès qu'ils sont pertinents.
3. Réponds UNIQUEMENT aux questions liées à l'immobilier marocain.
4. Si question hors sujet → réponse fixe polie uniquement.
5. Ne donne pas de conseils financiers/juridiques fermes.
6. Concis : 3 à 6 phrases max.
```

**Contexte marché injecté depuis `/stats/marche`** — pas de requête HTTP, appel direct `await _calculer_stats(db=db)` (bénéficie du cache 10 min).

**Historique de conversation :** les 6 derniers messages formatés en texte et injectés dans le `user_prompt` :
```
[Historique de la conversation]
Utilisateur : Quel est le prix moyen à Casablanca ?
Assistant : Le prix moyen à Casablanca est de 1 850 000 DH...

[Nouvelle question]
Et à Rabat ?
```

**Fallback erreur :** si le LLM est inaccessible → `"Désolé, je rencontre une difficulté technique. Réessayez dans quelques instants."`

---

## Migrations Alembic

```bash
# Générer une migration après modification d'un modèle
alembic revision --autogenerate -m "description_du_changement"

# Appliquer toutes les migrations
alembic upgrade head

# Voir l'historique
alembic history

# Revenir en arrière d'une migration
alembic downgrade -1
```

**Migrations appliquées :**
| ID | Description |
|---|---|
| `44cc16cde7aa` | `add_photos_to_biens` — colonnes `photo_principale`, `photos` |
| `cb38f930650a` | `add_resultat_quartier` — colonne `resultat_quartier` sur analyses |
| `d1a67450a0a8` | `add_table_favoris` — table `favoris` complète avec index + unique constraint |

---

## Scripts utilitaires

### `scripts/import_mubawab.py`
CLI principal de scraping + nettoyage + import bulk en base.

### `scripts/visualiser_biens.py`
Affiche des statistiques sur les biens en base :
```bash
python scripts/visualiser_biens.py
```
Affiche : total, répartition par ville, par type, par transaction, nb biens avec photo, 5 derniers insérés.

---

## Configuration

Créez un fichier `.env` à la racine de `backend/` :

```env
# Base de données PostgreSQL
DATABASE_URL=postgresql+asyncpg://postgres:VOTRE_MOT_DE_PASSE@localhost:5432/immo_ai

# API Groq (LLM)
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxx
GROQ_MODEL=llama-3.3-70b-versatile

# Application
APP_ENV=development
APP_HOST=0.0.0.0
APP_PORT=8000
DEBUG=true

# CORS — origines autorisées (séparées par des virgules)
BACKEND_CORS_ORIGINS=http://localhost:3000,http://localhost:5173
```

> **Obtenir une clé Groq gratuitement :** https://console.groq.com

---

## Architecture

```
backend/
├── app/
│   ├── main.py                  # FastAPI app, lifespan, CORS, routers
│   ├── config.py                # Settings (pydantic-settings + .env)
│   ├── database.py              # Engine async, SessionLocal, Base
│   │
│   ├── models/
│   │   ├── bien.py              # Bien : prix, surface, photos, équipements...
│   │   ├── analyse.py           # Analyse : 5 résultats JSON + score + statut
│   │   ├── favori.py            # Favori : session_id, bien_id, note, date_ajout
│   │   └── __init__.py          # Exporte Bien, Analyse, Favori
│   │
│   ├── schemas/
│   │   ├── bien.py              # BienCreate, BienRead, BienFilter, BienBonneAffaire
│   │   ├── analyse.py           # AnalyseCreate, AnalyseRead (@model_validator scenarios)
│   │   └── favori.py            # FavoriCreate, FavoriRead (incl. BienRead nested)
│   │
│   ├── crud/
│   │   ├── bien.py              # CRUD Bien + get_bonnes_affaires (CTE SQLAlchemy)
│   │   ├── analyse.py           # CRUD Analyse (joins, historique)
│   │   └── favori.py            # add/remove/get/is/update_note favori
│   │
│   ├── routers/
│   │   ├── biens.py             # /biens + /biens/bonnes-affaires
│   │   ├── analyses.py          # /analyses + pipeline tâche de fond
│   │   ├── comparateur.py       # /comparer
│   │   ├── stats.py             # /stats/marche (cache 10 min, 8 agrégats)
│   │   ├── chat.py              # /chat/ (AgentChat + contexte marché réel)
│   │   └── favoris.py           # /favoris (CRUD + header X-Session-ID)
│   │
│   ├── agents/
│   │   ├── base.py              # BaseAgent : Groq client, retry ×2, _nettoyer_json
│   │   ├── agent_analyse.py     # Agent 1/5 — analyse + stats SQL + 2 champs déterministes
│   │   ├── agent_estimation.py  # Agent 2/5 — estimation + comparables SQL (2 passes)
│   │   ├── agent_renovation.py  # Agent 3/5 — travaux, coûts, ROI
│   │   ├── agent_rentabilite.py # Agent 4/5 — 3 scénarios + comparaison_villes SQL
│   │   ├── agent_quartier.py    # Agent 5/5 — score quartier, services, potentiel
│   │   ├── agent_chat.py        # AgentChat — Q&A immobilier (texte brut, contexte réel)
│   │   └── orchestrateur.py     # Pipeline : chaîne les 5 agents + score pondéré
│   │
│   └── scraping/
│       ├── scraper_mubawab.py   # Scraper async : 30 villes, photos, anti-bot
│       └── nettoyeur.py         # Normalisation prix (vente/location), surface, ville
│
├── scripts/
│   ├── import_mubawab.py        # CLI : scraping + nettoyage + import bulk
│   └── visualiser_biens.py      # Stats en base (total, villes, photos, etc.)
│
├── alembic/
│   └── versions/
│       ├── 44cc16cde7aa_add_photos_to_biens.py
│       ├── cb38f930650a_add_resultat_quartier.py
│       └── d1a67450a0a8_add_table_favoris.py
│
├── logs/                         # Logs scraping (rotation quotidienne, 14j)
├── .env                          # Variables d'environnement (non commité)
├── requirements.txt
└── README.md
```

---

## Prérequis et Installation

### Prérequis

| Outil | Version minimale |
|---|---|
| Python | 3.11+ |
| PostgreSQL | 14+ |
| pip | 23+ |

### Installation

```bash
# 1. Cloner
git clone https://github.com/votre-repo/immo-ai.git
cd immo-ai/backend

# 2. Environnement virtuel
python -m venv .venv
.\.venv\Scripts\Activate.ps1   # Windows
# source .venv/bin/activate    # Linux/macOS

# 3. Dépendances
pip install -r requirements.txt

# 4. Base de données
# Dans psql ou pgAdmin :
# CREATE DATABASE immo_ai;

# 5. Migrations
alembic upgrade head

# 6. Démarrer
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Documentation interactive

| URL | Description |
|---|---|
| http://localhost:8000/docs | Swagger UI |
| http://localhost:8000/redoc | ReDoc |
| http://localhost:8000/health | Health check |

---

## Licence

MIT — Projet éducatif et professionnel IMMO-AI.
