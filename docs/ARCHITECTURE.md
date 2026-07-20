# IMMO-AI Architecture

## System Overview

IMMO-AI is a full-stack real estate analysis platform with a multi-agent AI pipeline. The system follows a microservices-inspired architecture with clear separation between backend API, frontend UI, and AI processing.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Frontend                              │
│                    React 19 + Vite                            │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │  Pages   │  │Components│  │ Services │  │  Utils   │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘  │
└────────────────────┬────────────────────────────────────────┘
                     │ HTTP/REST
                     │ Axios
┌────────────────────┴────────────────────────────────────────┐
│                      Backend API                             │
│                    FastAPI + SQLAlchemy                       │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │ Routers  │  │   CRUD   │  │  Models  │  │ Schemas  │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │              AI Agents Pipeline                       │  │
│  │  Analyse → Estimation → Renovation → Rentabilité →   │  │
│  │  Quartier                                            │  │
│  └──────────────────────────────────────────────────────┘  │
└────────────────────┬────────────────────────────────────────┘
                     │
         ┌───────────┼───────────┐
         │           │           │
    ┌────▼────┐ ┌───▼────┐ ┌───▼────┐
    │PostgreSQL│ │  Groq  │ │Nominatim│
    │ Database │ │  LLM   │ │  API   │
    └─────────┘ └────────┘ └────────┘
```

## Backend Architecture

### Layer Structure

```
backend/
├── app/
│   ├── main.py              # FastAPI application entry point
│   ├── config.py            # Configuration management
│   ├── database.py          # Database connection and session
│   ├── security.py          # JWT, password hashing
│   │
│   ├── models/              # SQLAlchemy ORM models
│   │   ├── bien.py
│   │   ├── analyse.py
│   │   └── user.py
│   │
│   ├── schemas/             # Pydantic schemas for validation
│   │   ├── bien.py
│   │   ├── analyse.py
│   │   └── user.py
│   │
│   ├── crud/                # Database operations
│   │   ├── bien.py
│   │   ├── analyse.py
│   │   └── user.py
│   │
│   ├── routers/             # API endpoints
│   │   ├── biens.py
│   │   ├── analyses.py
│   │   ├── chat.py
│   │   ├── stats.py
│   │   ├── favoris.py
│   │   ├── export.py
│   │   ├── semantic.py
│   │   ├── comparateur.py
│   │   └── auth.py
│   │
│   ├── agents/              # AI agents
│   │   ├── base.py          # Base agent with Groq integration
│   │   ├── orchestrateur.py # Pipeline orchestration
│   │   ├── agent_analyse.py
│   │   ├── agent_estimation.py
│   │   ├── agent_renovation.py
│   │   ├── agent_rentabilite.py
│   │   ├── agent_quartier.py
│   │   └── agent_chat.py
│   │
│   ├── services/            # Business logic services
│   │   └── embedding_store.py  # Semantic search embeddings
│   │
│   └── scraping/            # Web scrapers
│       ├── mubawab.py
│       └── nettoyeur.py
│
├── alembic/                 # Database migrations
├── scripts/                 # Utility scripts
└── requirements.txt
```

### Database Schema

#### Tables

**biens**
- Property listings from mubawab.ma
- Includes price, surface, location, features
- JSON field for photos array

**analyses**
- AI analysis results for properties
- JSON fields for each agent's output
- Global score and recommendation
- Status tracking (en_attente, en_cours, terminé, erreur)

**users**
- User accounts for authentication
- Email, hashed password, full name

**favoris**
- User favorites with session-based persistence
- Personal notes support

### AI Pipeline Architecture

#### Orchestration Flow

```
POST /analyses/ { bien_id: 42 }
         │
         ▼ (HTTP 202 - background task)
┌─────────────────────────────────┐
│   OrchestrateurAnalyse           │
│   - Opens independent DB session│
│   - Commits after each agent    │
│   - Passes context between agents│
└─────────────────────────────────┘
         │
         ├─→ AgentAnalyse
         │   - SQL: Market statistics
         │   - LLM: Quality analysis
         │   - Output: score_qualite, points_forts/faibles
         │
         ├─→ AgentEstimation
         │   - SQL: Comparable properties (±30% surface)
         │   - LLM: Price estimation
         │   - Output: prix_estime, fourchette, fiabilite
         │
         ├─→ AgentRenovation
         │   - LLM: Work detection, cost estimation
         │   - Output: travaux_urgents, cout_estime, ROI
         │
         ├─→ AgentRentabilite
         │   - SQL: City comparison (rentability)
         │   - LLM: 3 scenarios (pessimistic/realistic/optimistic)
         │   - Output: rendement_net, cashflow, scenarios
         │
         └─→ AgentQuartier
             - LLM: Neighborhood assessment
             - Output: score_quartier, services, potentiel
         │
         ▼
┌─────────────────────────────────┐
│   Global Score Calculation      │
│   - Weighted average (5 agents) │
│   - Recommendation generation  │
│   - Synthesis text generation   │
└─────────────────────────────────┘
```

#### Agent Details

**BaseAgent** (`agents/base.py`)
- Groq LLM integration with retry logic
- JSON response parsing and validation
- Temperature and max_tokens configuration
- Error handling with fallback

**AgentAnalyse** (28% weight)
- Enriches prompt with real-time SQL statistics
- Analyzes quality, conformity, alerts
- Calculates market tension index (deterministic)

**AgentEstimation** (17% weight)
- Two-pass SQL query for comparables
- Surface ±30% filter, then city-wide fallback
- Calculates market position (deterministic)

**AgentRenovation** (10% weight)
- Detects urgent and optional works
- Estimates costs in Moroccan DH
- Calculates renovation ROI

**AgentRentabilite** (25% weight)
- Moroccan context: 20% down payment, 5.5% interest, 20 years
- 6% acquisition costs (CRI + notary)
- IR tax (real regime or 40% flat)
- 3 scenarios with different assumptions

**AgentQuartier** (20% weight)
- Service proximity scoring
- Quality of life assessment
- Valorization potential

### Semantic Search Architecture

```
Application Startup
         │
         ▼
┌─────────────────────────────────┐
│   _warmup_embeddings()           │
│   - Async background task        │
│   - Non-blocking startup         │
└─────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│   EmbeddingStore.build()         │
│   - SELECT * FROM biens          │
│   - SentenceTransformer.encode() │
│   - Store in memory (numpy)      │
│   - N x 384 float32 matrix       │
└─────────────────────────────────┘

Query: GET /biens/semantic?q=...
         │
         ▼
┌─────────────────────────────────┐
│   encode(query) → 384d vector   │
│   - all-MiniLM-L6-v2 model      │
│   - ~50-100ms encoding time     │
└─────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│   Cosine Similarity Calculation │
│   - scores = embeddings @ q_vec │
│   - Dot product (normalized)    │
│   - <5ms for 100 properties     │
└─────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│   Filtering & Ranking           │
│   - Apply price/city filters    │
│   - Sort by similarity score    │
│   - Return top_n results       │
└─────────────────────────────────┘
```

## Frontend Architecture

### Component Structure

```
frontend/src/
├── main.jsx              # Entry point, Bootstrap imports, session init
├── App.jsx               # React Router v6 routing
│
├── pages/                # Page components
│   ├── LandingPage.jsx
│   ├── BiensPage.jsx
│   ├── BienDetailPage.jsx
│   ├── ComparePage.jsx
│   ├── MapPage.jsx
│   ├── FavorisPage.jsx
│   ├── DashboardPage.jsx
│   └── NotFoundPage.jsx
│
├── components/           # Reusable components
│   ├── layout/
│   │   ├── Navbar.jsx
│   │   └── Footer.jsx
│   ├── immobilier/
│   │   ├── BienCard.jsx
│   │   └── FiltresBar.jsx
│   ├── chat/
│   │   └── FloatingChat.jsx
│   ├── map/
│   │   ├── PropertyMap.jsx
│   │   └── StreetViewThumbnail.jsx
│   └── ui/
│       ├── Skeleton.jsx
│       └── EmptyState.jsx
│
├── services/             # API calls
│   └── api.js            # All Axios functions
│
├── utils/                # Utilities
│   ├── generateBienPDF.js
│   ├── compareStore.js
│   └── mapillary.js
│
├── styles/               # CSS
│   ├── variables.css     # Design system
│   └── global.css       # Global styles
│
├── context/              # React Context
├── hooks/                # Custom hooks
└── types/                # TypeScript types (if using TS)
```

### State Management

- **URL Parameters**: Routing, filters, comparison IDs
- **LocalStorage**: Session ID, comparison selection
- **React State**: Component-level state
- **Context API**: Authentication (currently disabled)

### Data Flow

```
User Action
     │
     ▼
Component Event Handler
     │
     ▼
Service Function (api.js)
     │
     ▼
Axios HTTP Request
     │
     ▼
Backend API (FastAPI)
     │
     ▼
Database / AI Agents
     │
     ▼
Response JSON
     │
     ▼
Component State Update
     │
     ▼
UI Re-render
```

### Key Features Implementation

#### Dynamic Neighborhood Filter
```
User selects city
     │
     ▼
GET /biens/quartiers?ville=Casablanca
     │
     ▼
Backend extracts quartiers from biens.ville field
     │
     ▼
Frontend displays neighborhood select
```

#### Property Comparison
```
User toggles comparison on BienCard
     │
     ▼
LocalStorage: compareStore.add(id)
     │
     ▼
Sticky bar shows selected count
     │
     ▼
User clicks "Comparer"
     │
     ▼
Navigate to /comparaison?ids=1,2,3
     │
     ▼
POST /comparer/ with IDs
     │
     ▼
Display side-by-side comparison
```

#### PDF Generation
```
User clicks "Exporter PDF"
     │
     ▼
generateBienPDF(bien, analyse)
     │
     ▼
jsPDF creates 2-page document
     │
     ├─ Page 1: Property card, score, KPIs
     └─ Page 2: AI agent results
     │
     ▼
Browser downloads PDF
```

## Data Flow Diagrams

### Property Analysis Flow

```
┌─────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│ Frontend│───►│  API     │───►│ Orchest. │───►│ Agent 1  │
└─────────┘    └──────────┘    └──────────┘    └──────────┘
                      │                │
                      │                ▼
                      │          ┌──────────┐
                      │          │  SQL     │
                      │          │ (stats)  │
                      │          └──────────┘
                      │                │
                      │                ▼
                      │          ┌──────────┐
                      └─────────►│ Groq LLM │
                                 └──────────┘
                                      │
                                      ▼
                              ┌──────────────┐
                              │ PostgreSQL   │
                              │ (save result)│
                              └──────────────┘
```

### Semantic Search Flow

```
┌─────────┐    ┌──────────┐    ┌──────────────┐
│ Frontend│───►│  API     │───►│ Embedding    │
│ Query   │    │ /semantic│    │ Store        │
└─────────┘    └──────────┘    └──────────────┘
                                    │
                                    ▼
                            ┌──────────────┐
                            │ Sentence-    │
                            │ Transformer  │
                            └──────────────┘
                                    │
                                    ▼
                            ┌──────────────┐
                            │ Numpy Matrix  │
                            │ (N x 384)     │
                            └──────────────┘
                                    │
                                    ▼
                            ┌──────────────┐
                            │ Cosine Sim   │
                            │ Calculation  │
                            └──────────────┘
                                    │
                                    ▼
                            ┌──────────────┐
                            │ Top Results  │
                            └──────────────┘
```

## Security Architecture

### Authentication Flow

```
┌─────────┐    ┌──────────┐    ┌──────────┐
│ Frontend│───►│ /auth/   │───►│ Validate │
│ Login   │    │ login    │    │ Password │
└─────────┘    └──────────┘    └──────────┘
                      │                │
                      │                ▼
                      │          ┌──────────┐
                      │          │ Generate │
                      │          │ JWT Token│
                      │          └──────────┘
                      │                │
                      ▼                │
              ┌──────────┐            │
              │ Return   │◄───────────┘
              │ Token    │
              └──────────┘
```

### Session Management

- **Session ID**: UUID generated on frontend first load
- **Storage**: LocalStorage
- **Header**: `X-Session-ID` sent with every request
- **Backend**: Used for favorites isolation
- **No JWT**: Currently disabled (rolled back)

## Performance Considerations

### Caching Strategy

- **Market Statistics**: 10-minute TTL in-memory cache
- **Semantic Search**: Embeddings cached in memory (numpy)
- **Neighborhoods**: Dynamic from database, no cache
- **API Responses**: No HTTP caching (consider adding)

### Database Optimization

- **Indexes**: On frequently queried fields (ville, type_bien, prix)
- **Async**: All database operations use SQLAlchemy async
- **Connection Pool**: Managed by asyncpg
- **CTE Queries**: Used for complex aggregations (bonnes-affaires)

### AI Performance

- **Parallel Processing**: Agents run sequentially (could be parallelized)
- **Retry Logic**: 2 retries on timeout/rate-limit
- **Context Passing**: Minimal context between agents
- **Batch Processing**: Embeddings encoded in batches (batch_size=64)

## Deployment Architecture

### Development Environment

```
Frontend (Vite dev server) :5173
         │
         │ Proxy
         ▼
Backend (FastAPI + Uvicorn) :8000
         │
         ▼
PostgreSQL :5433
```

### Production Recommendations

```
┌─────────────┐
│   Nginx     │ (Reverse proxy, SSL)
└──────┬──────┘
       │
       ├──────────────┐
       │              │
┌──────▼──────┐ ┌────▼─────┐
│  Frontend   │ │ Backend  │
│  (Static)   │ │ (FastAPI)│
└─────────────┘ └────┬─────┘
                     │
        ┌────────────┼────────────┐
        │            │            │
┌───────▼────┐ ┌────▼────┐ ┌────▼────┐
│ PostgreSQL  │ │  Groq   │ │Redis    │
│             │ │  LLM    │ │(cache)  │
└─────────────┘ └─────────┘ └─────────┘
```

### Docker Considerations

- **Backend**: Multi-stage build (Python slim)
- **Frontend**: Multi-stage build (Node → Nginx)
- **Database**: Official PostgreSQL image
- **Orchestration**: Docker Compose for local dev
- **Production**: Kubernetes or Docker Swarm

## Monitoring & Logging

### Backend Logging

- **Framework**: Loguru
- **Location**: `logs/mubawab_YYYY-MM-DD.log`
- **Rotation**: Daily, 14-day retention
- **Levels**: DEBUG, INFO, WARNING, ERROR

### Health Checks

- **Endpoint**: `GET /health`
- **Checks**: API status, database connectivity
- **Use**: Load balancers, Docker healthcheck

### Error Handling

- **Global**: FastAPI exception handlers
- **Agents**: Try/catch with status update
- **Database**: Transaction rollbacks on error
- **API**: Standardized error responses

## Scalability Considerations

### Horizontal Scaling

- **Stateless API**: FastAPI can be scaled horizontally
- **Session Storage**: Move from LocalStorage to Redis
- **Database**: Connection pooling, read replicas
- **Embeddings**: Redis or dedicated vector database (Pinecone, Weaviate)

### Vertical Scaling

- **CPU**: AI agents are CPU-intensive (LLM calls)
- **Memory**: Embeddings stored in memory (consider offloading)
- **I/O**: Database async operations help

### Bottlenecks

1. **AI Agent Latency**: Sequential LLM calls (~5-10s total)
2. **Embedding Build**: Startup time (~10-30s for 1000 properties)
3. **Database Queries**: Complex aggregations (stats, bonnes-affaires)
4. **Web Scraping**: Rate-limited by mubawab.ma

## Future Architecture Improvements

1. **Message Queue**: Use Celery/Redis for async agent pipeline
2. **Vector Database**: Pinecone/Weaviate for semantic search
3. **Caching Layer**: Redis for frequent queries
4. **Microservices**: Separate AI processing from API
5. **GraphQL**: Replace REST for flexible queries
6. **WebSocket**: Real-time updates for analysis status
