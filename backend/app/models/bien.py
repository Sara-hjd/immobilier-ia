from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    Index,
    Integer,
    JSON,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

if TYPE_CHECKING:
    from app.models.analyse import Analyse

from app.database import Base


class Bien(Base):
    __tablename__ = "biens"

    # ── Clé primaire ───────────────────────────────────────────────────────────
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)

    # ── Identification & source ────────────────────────────────────────────────
    titre: Mapped[str] = mapped_column(String(500), nullable=False)
    # Titre de l'annonce tel qu'affiché sur le site source

    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Description complète de l'annonce (texte libre)

    url_source: Mapped[str | None] = mapped_column(String(1000), nullable=True, unique=True)
    # URL de l'annonce d'origine (SeLoger, LeBonCoin, etc.) — unique pour éviter les doublons

    source: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # Nom du site de scraping (ex: "seloger", "leboncoin", "pap")

    photo_principale: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    # URL de la première photo (CDN mubawab-media.com) — pour la vignette frontend

    photos: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # Liste de toutes les URLs de photos ["https://...", "https://..."] — galerie frontend

    # ── Type & localisation ────────────────────────────────────────────────────
    type_bien: Mapped[str] = mapped_column(String(50), nullable=False)
    # Type de bien : "appartement", "maison", "studio", "loft", "terrain", etc.

    ville: Mapped[str] = mapped_column(String(200), nullable=False)
    # Ville où se situe le bien

    code_postal: Mapped[str | None] = mapped_column(String(10), nullable=True)
    # Code postal (ex: "75001", "69003")

    adresse: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Adresse complète si disponible

    departement: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # Département (ex: "Paris", "Rhône")

    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Coordonnée GPS latitude — pour les analyses de quartier

    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Coordonnée GPS longitude

    # ── Prix ───────────────────────────────────────────────────────────────────
    prix: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Prix de vente ou loyer mensuel en euros

    prix_m2: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Prix au m² calculé (prix / surface) — utile pour les comparaisons

    charges: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Charges mensuelles en euros (pour les appartements en copropriété)

    # ── Caractéristiques physiques ─────────────────────────────────────────────
    surface: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Surface habitable en m²

    surface_terrain: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Surface du terrain en m² (maisons / terrains)

    nb_pieces: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Nombre total de pièces (T1, T2, T3...)

    nb_chambres: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Nombre de chambres séparées

    nb_sdb: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Nombre de salles de bain / salles d'eau

    etage: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Étage du bien (0 = rez-de-chaussée)

    nb_etages: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Nombre total d'étages de l'immeuble

    annee_construction: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Année de construction du bâtiment

    # ── Équipements & options ──────────────────────────────────────────────────
    ascenseur: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Présence d'un ascenseur dans l'immeuble

    parking: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Place de parking incluse ou disponible

    cave: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Cave ou box de stockage inclus

    balcon: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Présence d'un balcon

    terrasse: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Présence d'une terrasse

    jardin: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Présence d'un jardin privatif

    meuble: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Bien proposé meublé (location uniquement)

    # ── Performance énergétique ────────────────────────────────────────────────
    dpe: Mapped[str | None] = mapped_column(String(5), nullable=True)
    # Diagnostic de Performance Énergétique : lettre de A (très bon) à G (passoire)

    ges: Mapped[str | None] = mapped_column(String(5), nullable=True)
    # Émissions de Gaz à Effet de Serre : lettre de A à G

    # ── Transaction ───────────────────────────────────────────────────────────
    type_transaction: Mapped[str] = mapped_column(
        String(20), nullable=False, default="vente"
    )
    # Type de transaction : "vente" ou "location"

    statut: Mapped[str] = mapped_column(
        String(50), nullable=False, default="disponible"
    )
    # Statut de l'annonce : "disponible", "vendu", "loué", "retiré"

    # ── Métadonnées ────────────────────────────────────────────────────────────
    date_publication: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    # Date de publication originale de l'annonce sur le site source

    date_import: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    # Date d'import automatique dans notre base (générée par le serveur)

    date_maj: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )
    # Date de dernière mise à jour de l'enregistrement

    # ── Relation SQLAlchemy vers Analyse ──────────────────────────────────────
    analyses: Mapped[list["Analyse"]] = relationship(
        "Analyse", back_populates="bien", cascade="all, delete-orphan"
    )
    # Liste de toutes les analyses liées à ce bien : bien.analyses
    # cascade="all, delete-orphan" : supprime les analyses si le bien est supprimé

    # ── Index pour les recherches fréquentes ──────────────────────────────────
    __table_args__ = (
        Index("ix_biens_ville", "ville"),
        # Accélère les filtres par ville (requête la plus fréquente)

        Index("ix_biens_type_bien", "type_bien"),
        # Accélère les filtres par type (appartement, maison...)

        Index("ix_biens_ville_type", "ville", "type_bien"),
        # Index composite pour les recherches combinées ville + type

        Index("ix_biens_prix", "prix"),
        # Accélère les tris et filtres par prix
    )
