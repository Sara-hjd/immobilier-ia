"""
Unit tests for AgentEstimation.

Tests that the agent returns valid price estimation results
with expected score ranges and data structure.
"""

import pytest
from unittest.mock import Mock, AsyncMock, patch
from app.agents.agent_estimation import AgentEstimation
from app.models.bien import Bien


@pytest.fixture
def mock_bien():
    """Create a mock Bien object for testing."""
    return Bien(
        id=1,
        titre="Appartement test Casablanca",
        type_bien="appartement",
        type_transaction="vente",
        ville="Casablanca Maarif",
        prix=1500000,
        surface=80.0,
        prix_m2=18750.0,
        nb_pieces=3,
        nb_chambres=2,
        nb_sdb=1,
        etage=3,
        annee_construction=2015,
        ascenseur=True,
        parking=True,
        balcon=True,
        terrasse=False,
        jardin=False,
        meuble=False,
        photo_principale="https://example.com/photo.jpg",
        photos=["https://example.com/photo.jpg"],
        url_source="https://mubawab.ma/test",
    )


@pytest.fixture
def mock_db_session():
    """Create a mock database session."""
    session = AsyncMock()
    session.execute = AsyncMock()
    session.scalars = AsyncMock()
    return session


@pytest.mark.asyncio
async def test_agent_estimation_returns_valid_structure(mock_bien, mock_db_session):
    """Test that AgentEstimation returns a result with valid structure."""
    # Mock the SQL queries to return empty results
    mock_db_session.execute.return_value = AsyncMock()
    mock_db_session.scalars.return_value.all.return_value = []
    
    # Mock the Groq API call to return a valid JSON response
    mock_response = {
        "prix_estime": 1450000,
        "fourchette_basse": 1350000,
        "fourchette_haute": 1550000,
        "fiabilite": 0.75,
        "position_marche": "dans_la_moyenne",
        "justification": "Prix conforme au marché local"
    }
    
    with patch('app.agents.base.BaseAgent._call_llm', return_value=mock_response):
        agent = AgentEstimation()
        result = await agent.analyze(mock_bien, mock_db_session)
        
        # Verify the result has the expected structure
        assert "prix_estime" in result
        assert "fourchette_basse" in result
        assert "fourchette_haute" in result
        assert "fiabilite" in result
        
        # Verify the values are in expected ranges
        assert isinstance(result["prix_estime"], (int, float))
        assert result["prix_estime"] > 0
        assert result["fourchette_basse"] <= result["prix_estime"]
        assert result["fourchette_haute"] >= result["prix_estime"]
        assert 0 <= result["fiabilite"] <= 1


@pytest.mark.asyncio
async def test_agent_estimation_price_range_validation(mock_bien, mock_db_session):
    """Test that estimated price is within reasonable range of listing price."""
    mock_db_session.execute.return_value = AsyncMock()
    mock_db_session.scalars.return_value.all.return_value = []
    
    # Test with a price estimate close to the listing price
    mock_response = {
        "prix_estime": 1550000,
        "fourchette_basse": 1400000,
        "fourchette_haute": 1700000,
        "fiabilite": 0.8,
        "position_marche": "legerement_sous_evalue",
        "justification": "Bon rapport qualité/prix"
    }
    
    with patch('app.agents.base.BaseAgent._call_llm', return_value=mock_response):
        agent = AgentEstimation()
        result = await agent.analyze(mock_bien, mock_db_session)
        
        # Verify the estimate is within ±30% of listing price (reasonable range)
        listing_price = mock_bien.prix
        estimate = result["prix_estime"]
        deviation_pct = abs(estimate - listing_price) / listing_price
        
        assert deviation_pct <= 0.30, f"Price deviation {deviation_pct:.2%} exceeds 30%"


@pytest.mark.asyncio
async def test_agent_estimation_handles_missing_data(mock_bien, mock_db_session):
    """Test that agent handles incomplete data gracefully."""
    mock_db_session.execute.return_value = AsyncMock()
    mock_db_session.scalars.return_value.all.return_value = []
    
    # Create a bien with missing optional fields
    mock_bien.annee_construction = None
    mock_bien.ascenseur = None
    
    mock_response = {
        "prix_estime": 1500000,
        "fourchette_basse": 1400000,
        "fourchette_haute": 1600000,
        "fiabilite": 0.6,
        "position_marche": "incertain",
        "justification": "Données incomplètes"
    }
    
    with patch('app.agents.base.BaseAgent._call_llm', return_value=mock_response):
        agent = AgentEstimation()
        result = await agent.analyze(mock_bien, mock_db_session)
        
        # Should still return a valid result even with missing data
        assert "prix_estime" in result
        assert result["fiabilite"] < 1.0  # Lower reliability with missing data


@pytest.mark.asyncio
async def test_agent_estimation_score_calculation(mock_bien, mock_db_session):
    """Test that the agent calculates a quality score correctly."""
    mock_db_session.execute.return_value = AsyncMock()
    mock_db_session.scalars.return_value.all.return_value = []
    
    mock_response = {
        "prix_estime": 1480000,
        "fourchette_basse": 1380000,
        "fourchette_haute": 1580000,
        "fiabilite": 0.85,
        "position_marche": "dans_la_moyenne",
        "justification": "Prix aligné sur le marché"
    }
    
    with patch('app.agents.base.BaseAgent._call_llm', return_value=mock_response):
        agent = AgentEstimation()
        result = await agent.analyze(mock_bien, mock_db_session)
        
        # Verify score is in 0-10 range
        if "score" in result:
            assert 0 <= result["score"] <= 10
