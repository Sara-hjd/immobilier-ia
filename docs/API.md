# IMMO-AI API Documentation

## Base URL

```
http://localhost:8000/api
```

## Authentication

Most endpoints require session-based authentication via the `X-Session-ID` header:

```http
X-Session-ID: <uuid-frontend>
```

The session ID is generated automatically by the frontend and stored in LocalStorage.

## Endpoints

### Health Check

#### GET /health

Check API and database status.

**Response:**
```json
{
  "status": "ok",
  "api": "ok",
  "database": "ok",
  "env": "development",
  "version": "1.0.0"
}
```

---

### Properties (Biens)

#### GET /biens/

List properties with pagination and filters.

**Query Parameters:**
- `ville` (string): Filter by city (ILIKE match)
- `type_bien` (string): Property type (appartement, villa, bureau, terrain, etc.)
- `type_transaction` (string): Transaction type (vente, location)
- `prix_min` (number): Minimum price in DH
- `prix_max` (number): Maximum price in DH
- `surface_min` (number): Minimum surface in m²
- `surface_max` (number): Maximum surface in m²
- `nb_pieces_min` (number): Minimum number of rooms
- `nb_pieces_max` (number): Maximum number of rooms
- `page` (number): Page number (default: 1)
- `limit` (number): Items per page (default: 20, max: 100)

**Response:**
```json
{
  "items": [
    {
      "id": 1,
      "titre": "Appartement moderne Casablanca",
      "type_bien": "appartement",
      "type_transaction": "vente",
      "ville": "Casablanca Maarif",
      "prix": 1750000,
      "surface": 95.0,
      "prix_m2": 18421.0,
      "nb_pieces": 3,
      "nb_chambres": 2,
      "photo_principale": "https://...",
      "date_import": "2026-05-03T10:00:00"
    }
  ],
  "total": 150,
  "page": 1,
  "limit": 20,
  "pages": 8
}
```

#### GET /biens/{id}

Get property details by ID.

**Response:**
```json
{
  "id": 1,
  "titre": "Appartement moderne Casablanca",
  "type_bien": "appartement",
  "type_transaction": "vente",
  "ville": "Casablanca Maarif",
  "prix": 1750000,
  "surface": 95.0,
  "prix_m2": 18421.0,
  "nb_pieces": 3,
  "nb_chambres": 2,
  "nb_sdb": 1,
  "etage": 3,
  "annee_construction": 2015,
  "ascenseur": true,
  "parking": true,
  "balcon": true,
  "terrasse": false,
  "jardin": false,
  "meuble": false,
  "photo_principale": "https://...",
  "photos": ["https://...", "https://..."],
  "url_source": "https://mubawab.ma/...",
  "date_import": "2026-05-03T10:00:00"
}
```

#### GET /biens/villes

Get list of available cities (≥ 5 properties).

**Response:**
```json
[
  "Casablanca",
  "Rabat",
  "Marrakech",
  "Tanger",
  "Fès"
]
```

#### GET /biens/quartiers?ville={ville}

Get available neighborhoods for a city.

**Query Parameters:**
- `ville` (string): City name

**Response:**
```json
[
  "Aïn Chock",
  "Aïn Sebaâ",
  "Anfa",
  "Bourgogne",
  "Maarif"
]
```

#### GET /biens/stats

Get global market statistics.

**Response:**
```json
{
  "total_biens": 1500,
  "prix_moyen": 1850000,
  "surface_moyenne": 95.5,
  "prix_m2_moyen": 19371,
  "villes_count": 30
}
```

#### GET /biens/search?q={query}

Full-text search.

**Query Parameters:**
- `q` (string): Search query

#### GET /biens/bonnes-affaires?seuil_pct=15&limit=20

Get underpriced properties (good deals).

**Query Parameters:**
- `seuil_pct` (number): Percentage threshold (default: 15)
- `limit` (number): Max results (default: 20)

**Response:**
```json
{
  "total": 12,
  "seuil_applique_pct": 15.0,
  "biens": [
    {
      "id": 847,
      "titre": "...",
      "prix": 950000,
      "prix_m2": 10500,
      "ecart_marche_pct": -22.3
    }
  ]
}
```

#### GET /biens/semantic?q={query}

Semantic search with natural language.

**Query Parameters:**
- `q` (string): Natural language query (required)
- `top_n` (number): Number of results (default: 10, max: 20)
- `prix_min` (number): Minimum price filter
- `prix_max` (number): Maximum price filter
- `ville` (string): City filter
- `type_transaction` (string): Transaction type filter
- `type_bien` (string): Property type filter
- `rebuild` (boolean): Force index rebuild (admin)

**Response:**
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
        "prix": 580000,
        "surface": 35.0,
        "prix_m2": 16571.0
      }
    }
  ]
}
```

#### GET /biens/semantic/status

Get semantic search index status.

**Response:**
```json
{
  "status": "ready",
  "nb_indexed": 87,
  "last_updated": "2026-05-03T10:00:00"
}
```

---

### Analyses

#### POST /analyses/

Launch AI analysis for a property (async, returns HTTP 202).

**Request Body:**
```json
{
  "bien_id": 42
}
```

**Response (202 Accepted):**
```json
{
  "id": 7,
  "statut": "en_attente",
  "score_global": null
}
```

#### GET /analyses/{id}

Get complete analysis result.

**Response:**
```json
{
  "id": 7,
  "bien_id": 42,
  "statut": "terminé",
  "score_global": 7.2,
  "recommandation": "acheter",
  "synthese": "Appartement 95m² à Casablanca affiché à 1,750,000 DH...",
  "resultat_analyse": {
    "points_forts": ["Vue dégagée", "Quartier calme"],
    "points_faibles": ["Pas d'ascenseur"],
    "score_qualite": 7.2,
    "indice_tension_marche": 6.4
  },
  "resultat_estimation": {
    "prix_estime": 1750000,
    "fourchette_basse": 1600000,
    "fourchette_haute": 1900000,
    "fiabilite": 0.78
  },
  "resultat_renovation": {
    "travaux_urgents": ["Ravalement façade"],
    "cout_estime_max": 45000,
    "roi_travaux_pct": 28
  },
  "resultat_rentabilite": {
    "loyer_estime": 8500,
    "rendement_brut_pct": 5.83,
    "rendement_net_pct": 3.9,
    "cashflow_mensuel": 320,
    "verdict": "moyen",
    "scenarios": {
      "pessimiste": {"cashflow_mensuel": -180, "verdict": "mauvais"},
      "realiste": {"cashflow_mensuel": 320, "verdict": "moyen"},
      "optimiste": {"cashflow_mensuel": 780, "verdict": "bon"}
    }
  },
  "resultat_quartier": {
    "score_quartier": 7.5,
    "potentiel_valorisation": "fort",
    "proximite_services": {
      "transports": 8,
      "ecoles": 7,
      "commerces": 9
    }
  },
  "date_creation": "2026-05-03T10:00:00",
  "date_maj": "2026-05-03T10:05:00"
}
```

#### GET /analyses/{id}/status

Get analysis status (lightweight for polling).

**Response:**
```json
{
  "id": 7,
  "statut": "en_cours",
  "score_global": null,
  "recommandation": null
}
```

#### GET /analyses/bien/{bien_id}

Get analysis history for a property.

#### GET /analyses/historique/

Get global analysis history.

---

### Statistics

#### GET /stats/marche

Get 8 market aggregates in one response (cached 10 minutes).

**Response:**
```json
{
  "prix_moyen_par_ville": {
    "Casablanca": 1850000,
    "Rabat": 2100000
  },
  "prix_m2_moyen_par_ville": {
    "Casablanca": 19371,
    "Rabat": 18500
  },
  "distribution_types_bien": {
    "appartement": 800,
    "villa": 300,
    "bureau": 200
  },
  "top_villes_nb_annonces": [
    {"ville": "Casablanca", "count": 500},
    {"ville": "Rabat", "count": 300}
  ],
  "stats_globales": {
    "count": 1500,
    "avg_prix": 1850000,
    "avg_surface": 95.5,
    "avg_prix_m2": 19371
  },
  "distribution_prix": {
    "0-500k": 100,
    "500k-1M": 300,
    "1M-2M": 600,
    "2M+": 500
  },
  "top_villes_rentabilite": {
    "Casablanca": 4.2,
    "Marrakech": 5.1
  }
}
```

---

### Chat

#### POST /chat/

Send message to AI assistant with market context.

**Headers:**
```
X-Session-ID: <uuid-frontend>
```

**Request Body:**
```json
{
  "message": "Quel est le rendement moyen à Marrakech ?",
  "historique": [
    {"role": "user", "content": "Bonjour"},
    {"role": "assistant", "content": "Bonjour, comment puis-je vous aider ?"}
  ]
}
```

**Response:**
```json
{
  "reponse": "À Marrakech, le rendement net moyen est de 5.1%...",
  "timestamp": "2026-05-03T10:00:00"
}
```

---

### Favorites

All endpoints require `X-Session-ID` header.

#### GET /favoris/

Get user's favorites.

**Response:**
```json
[
  {
    "id": 1,
    "bien_id": 42,
    "bien": {
      "id": 42,
      "titre": "Appartement moderne",
      "prix": 1750000
    },
    "note_personnelle": "Très bon rapport qualité/prix",
    "date_ajout": "2026-05-03T10:00:00"
  }
]
```

#### POST /favoris/{bien_id}

Add property to favorites.

**Response (201 Created):**
```json
{
  "id": 1,
  "bien_id": 42,
  "bien": {...},
  "date_ajout": "2026-05-03T10:00:00"
}
```

#### DELETE /favoris/{bien_id}

Remove property from favorites.

**Response (204 No Content)**

#### GET /favoris/{bien_id}/check

Check if property is in favorites.

**Response:**
```json
{
  "est_favori": true
}
```

#### PATCH /favoris/{bien_id}/note

Update personal note.

**Request Body:**
```json
{
  "note": "Prévoir visite"
}
```

**Response:**
```json
{
  "id": 1,
  "bien_id": 42,
  "note_personnelle": "Prévoir visite"
}
```

---

### Comparison

#### POST /comparer/

Compare multiple properties.

**Request Body:**
```json
{
  "bien_ids": [1, 5, 12]
}
```

**Response:**
```json
{
  "biens": [
    {"id": 1, "titre": "...", "score_global": 7.2},
    {"id": 5, "titre": "...", "score_global": 6.8},
    {"id": 12, "titre": "...", "score_global": 8.1}
  ],
  "meilleur_choix": 12,
  "raison": "Meilleur score global et prix/m² compétitif"
}
```

---

### Export

#### GET /export/excel?ids=1,2,3

Export properties to Excel file.

**Query Parameters:**
- `ids` (string): Comma-separated property IDs (max 50)

**Response:**
- Content-Type: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- Content-Disposition: `attachment; filename="export_biens.xlsx"`

**Columns:** ID, Title, City, Property Type, Transaction, Price (DH), Surface (m²), Price/m² (DH), Rooms, Bedrooms, Parking, Balcon, Terrace, Furnished

---

### Authentication

#### POST /auth/register

Register new user.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123",
  "full_name": "John Doe"
}
```

#### POST /auth/login

Login user.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123"
}
```

**Response:**
```json
{
  "access_token": "eyJ0eXAiOiJKV1QiLCJhbGc...",
  "refresh_token": "eyJ0eXAiOiJKV1QiLCJhbGc...",
  "token_type": "bearer"
}
```

#### POST /auth/refresh

Refresh access token.

**Request Body:**
```json
{
  "refresh_token": "eyJ0eXAiOiJKV1QiLCJhbGc..."
}
```

---

## Error Responses

All endpoints may return standard error responses:

```json
{
  "detail": "Error message description"
}
```

**Common HTTP Status Codes:**
- `200 OK`: Successful request
- `201 Created`: Resource created successfully
- `202 Accepted`: Request accepted for processing
- `204 No Content`: Successful request with no response body
- `400 Bad Request`: Invalid request parameters
- `401 Unauthorized`: Authentication required
- `404 Not Found`: Resource not found
- `422 Unprocessable Entity`: Validation error
- `429 Too Many Requests`: Rate limit exceeded
- `500 Internal Server Error`: Server error

---

## Rate Limiting

Current implementation does not enforce rate limiting. Consider implementing rate limiting for production use.

---

## Pagination

List endpoints support pagination:

- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20, max: 100)

Response includes:
- `total`: Total number of items
- `page`: Current page number
- `limit`: Items per page
- `pages`: Total number of pages
