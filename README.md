# IMMO-AI

<div align="center">

**Intelligent Real Estate Analysis Platform for the Moroccan Market**

[![CI](https://github.com/Sara-hjd/immobilier-ia/actions/workflows/ci.yml/badge.svg)](https://github.com/Sara-hjd/immobilier-ia/actions/workflows/ci.yml)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.111.0-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19.2.5-61DAFB?style=flat-square&logo=react)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Async-336791?style=flat-square&logo=postgresql)](https://www.postgresql.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

*A multi-agent AI pipeline for property analysis, market insights, and investment recommendations*

</div>

---

## 🌟 Overview

IMMO-AI is a comprehensive real estate analysis platform specifically designed for the Moroccan market. It leverages a sophisticated multi-agent AI pipeline to provide:

- **Property Analysis**: 5 specialized AI agents analyze quality, price estimation, renovation needs, profitability, and neighborhood quality
- **Market Intelligence**: Real-time statistics, price trends, and comparative analysis
- **Smart Search**: Semantic search powered by sentence-transformers embeddings
- **Interactive Maps**: Heatmaps, clustering, and property visualization with Leaflet
- **Investment Tools**: ROI calculations, scenario modeling, and "good deals" detection
- **Data Export**: Excel and PDF reports for professional presentations

## 🏗️ Architecture

### Backend Stack
- **Framework**: FastAPI 0.111.0 with async/await
- **Database**: PostgreSQL with SQLAlchemy 2.0 async
- **AI Engine**: Groq LLM (llama-3.3-70b-versatile)
- **Web Scraping**: BeautifulSoup4 + httpx for mubawab.ma
- **Semantic Search**: sentence-transformers (all-MiniLM-L6-v2)
- **Authentication**: JWT with python-jose & passlib

### Frontend Stack
- **Framework**: React 19.2.5 with Vite 8.0.10
- **Routing**: React Router DOM v7
- **UI**: Bootstrap 5.3.8
- **Maps**: Leaflet + react-leaflet-cluster + leaflet.heat
- **Charts**: Recharts 3.8.1
- **PDF Generation**: jsPDF 4.2.1
- **HTTP Client**: Axios

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- PostgreSQL 14+
- Groq API key ([Get one here](https://console.groq.com/))

### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your database credentials and Groq API key

# Run database migrations
alembic upgrade head

# Start the server
python main.py
# API available at http://localhost:8000
# Documentation at http://localhost:8000/docs
```

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env.local
# Edit .env.local if needed (defaults to http://localhost:8000)

# Start development server
npm run dev
# Frontend available at http://localhost:5173
```

## 🤖 AI Pipeline

The platform uses a 5-agent sequential pipeline for comprehensive property analysis:

```
POST /analyses/ { "bien_id": 42 }
         │
         ▼ (background task - HTTP 202)
   Orchestrateur
         │
         ├─ 1/5 AgentAnalyse      → Quality score, market comparison, alerts
         ├─ 2/5 AgentEstimation   → Price estimation, market position
         ├─ 3/5 AgentRenovation   → Work needed, costs, ROI
         ├─ 4/5 AgentRentabilite  → 3 scenarios (pessimistic/realistic/optimistic)
         └─ 5/5 AgentQuartier     → Neighborhood score, services proximity
                   │
                   ▼
         Global Score (0-10) + Recommendation
```

**Score Weighting:**
- AgentAnalyse: 28%
- AgentEstimation: 17%
- AgentRenovation: 10%
- AgentRentabilite: 25%
- AgentQuartier: 20%

## 📊 Key Features

### Property Analysis
- **Multi-dimensional scoring**: Quality, price accuracy, renovation potential, profitability, neighborhood
- **Market comparison**: Real-time SQL-enriched statistics from comparable properties
- **Investment scenarios**: Pessimistic, realistic, and optimistic ROI projections
- **Moroccan context**: Local tax rules (IR), acquisition costs, vacancy rates

### Smart Search
- **Semantic search**: Natural language queries with cosine similarity
- **Budget extraction**: Automatic detection from queries ("budget 600k")
- **Hybrid filtering**: Combine semantic search with structured filters

### Interactive Maps
- **Property markers**: Color-coded by transaction type
- **Heatmaps**: Price/m² distribution with dynamic legend
- **Clustering**: Automatic marker grouping for dense areas
- **Satellite view**: Toggle between OSM and Esri WorldImagery
- **Street view**: Mapillary integration (optional)

### Data Export
- **Excel export**: Styled .xlsx with 14 columns, professional formatting
- **PDF reports**: 2-page professional reports with AI analysis
- **Comparison tool**: Side-by-side property comparison with automatic best choice

## 📁 Project Structure

```
IMMO-AI/
├── backend/
│   ├── app/
│   │   ├── agents/          # AI agents (analyse, estimation, renovation, etc.)
│   │   ├── crud/            # Database operations
│   │   ├── models/          # SQLAlchemy models
│   │   ├── routers/         # API endpoints
│   │   ├── schemas/         # Pydantic schemas
│   │   ├── scraping/        # Web scrapers
│   │   ├── services/        # Business logic (embeddings, etc.)
│   │   ├── config.py        # Configuration
│   │   ├── database.py      # Database connection
│   │   ├── security.py      # JWT, password hashing
│   │   └── main.py          # FastAPI app
│   ├── alembic/             # Database migrations
│   ├── scripts/             # Utility scripts (import, visualization)
│   ├── requirements.txt
│   └── README.md
├── frontend/
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── pages/           # Page components
│   │   ├── services/        # API calls
│   │   ├── utils/           # Utilities (PDF, map, etc.)
│   │   └── styles/          # CSS
│   ├── package.json
│   └── README.md
└── README.md
```

## 🔧 Configuration

### Backend Environment Variables
See `backend/.env.example` for required variables:
- `DATABASE_URL`: PostgreSQL connection string
- `GROQ_API_KEY`: Groq API key for LLM access
- `SECRET_KEY`: JWT signing key
- `APP_ENV`: development/production
- `DEBUG`: Enable/disable debug mode

### Frontend Environment Variables
See `frontend/.env.example` for optional variables:
- `VITE_API_URL`: Backend API URL (defaults to proxy)
- `VITE_MAPILLARY_ACCESS_TOKEN`: Optional Mapillary token for street view

## 📖 API Documentation

Interactive API documentation is available at `/docs` (Swagger UI) and `/redoc` (ReDoc) when running in development mode.

Key endpoints:
- `GET /biens/` - List properties with filters
- `POST /analyses/` - Trigger AI analysis
- `GET /biens/semantic` - Semantic search
- `GET /stats/marche` - Market statistics
- `POST /chat/` - AI assistant chat

For detailed API documentation, see [docs/API.md](docs/API.md).

## 🧪 Testing

```bash
# Backend tests
cd backend
pytest

# Frontend linting
cd frontend
npm run lint
```

## 🤝 Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## 📄 License

This project is licensed under the MIT License - see [LICENSE](LICENSE) for details.

## 👨‍💻 Author

**Sara Hajdaoui**
- GitHub: [@Sara-hjd](https://github.com/Sara-hjd)
- LinkedIn: [linkedin.com/in/sara-hajdaoui](https://linkedin.com/in/sara-hajdaoui)

## 🙏 Acknowledgments

- Groq for providing fast LLM inference
- mubawab.ma as the data source for Moroccan real estate listings
- The open-source community for the excellent tools and libraries used

## 🤝 Data Ethics & Scraping

This project uses web scraping to collect real estate data from mubawab.ma for educational and research purposes. We follow ethical scraping practices:

- **Rate Limiting**: Requests are throttled to avoid overloading the target server
- **robots.txt Compliance**: We respect the site's robots.txt directives
- **Non-Commercial Use**: Data is used solely for educational purposes and portfolio demonstration
- **Data Freshness**: Scraping is performed periodically, not in real-time, to minimize impact
- **Attribution**: We clearly acknowledge mubawab.ma as the data source

This project does not compete with the original service and is intended to demonstrate technical skills in AI/ML and full-stack development.

---

<div align="center">

**Built with ❤️ for the Moroccan real estate market**

</div>
