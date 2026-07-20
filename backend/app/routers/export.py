from io import BytesIO

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.bien import Bien

router = APIRouter(prefix="/export", tags=["Export"])

# ── Styles ─────────────────────────────────────────────────────────────────────
_HEADER_FILL = PatternFill("solid", fgColor="2D3A8C")
_HEADER_FONT = Font(bold=True, color="FFFFFF", size=11)
_ALT_FILL    = PatternFill("solid", fgColor="EEF2FF")
_BORDER_SIDE = Side(style="thin", color="D1D5DB")
_BORDER      = Border(
    left=_BORDER_SIDE, right=_BORDER_SIDE,
    top=_BORDER_SIDE,  bottom=_BORDER_SIDE,
)
_CENTER = Alignment(horizontal="center", vertical="center")
_LEFT   = Alignment(horizontal="left",   vertical="center", wrap_text=True)

# (label, attribut_bien, largeur_colonne, alignement)
_COLUMNS = [
    ("ID",             "id",               8,  "center"),
    ("Titre",          "titre",           45,  "left"),
    ("Ville",          "ville",           28,  "left"),
    ("Type de bien",   "type_bien",       18,  "center"),
    ("Transaction",    "type_transaction",15,  "center"),
    ("Prix (DH)",      "prix",            16,  "center"),
    ("Surface (m²)",   "surface",         14,  "center"),
    ("Prix/m² (DH)",   "prix_m2",         14,  "center"),
    ("Pièces",         "nb_pieces",       10,  "center"),
    ("Chambres",       "nb_chambres",     10,  "center"),
    ("Parking",        "parking",         10,  "center"),
    ("Balcon",         "balcon",          10,  "center"),
    ("Terrasse",       "terrasse",        10,  "center"),
    ("Meublé",         "meuble",          10,  "center"),
]


def _cell_value(bien: Bien, attr: str):
    raw = getattr(bien, attr, None)
    if isinstance(raw, bool):
        return "Oui" if raw else "Non"
    if attr == "prix_m2" and raw is not None:
        return round(raw, 0)
    return raw


def _build_workbook(biens: list[Bien]) -> BytesIO:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Biens immobiliers"

    # ── En-têtes ───────────────────────────────────────────────────────────────
    for col_idx, (label, _, width, _align) in enumerate(_COLUMNS, start=1):
        cell = ws.cell(row=1, column=col_idx, value=label)
        cell.fill      = _HEADER_FILL
        cell.font      = _HEADER_FONT
        cell.border    = _BORDER
        cell.alignment = _CENTER
        ws.column_dimensions[get_column_letter(col_idx)].width = width
    ws.row_dimensions[1].height = 30

    # ── Données ────────────────────────────────────────────────────────────────
    for row_idx, bien in enumerate(biens, start=2):
        alt = (row_idx % 2 == 0)
        for col_idx, (_, attr, _, align) in enumerate(_COLUMNS, start=1):
            value = _cell_value(bien, attr)
            cell  = ws.cell(row=row_idx, column=col_idx, value=value)
            cell.border    = _BORDER
            cell.alignment = _LEFT if align == "left" else _CENTER
            if alt:
                cell.fill = _ALT_FILL
            if attr == "prix":
                cell.number_format = "#,##0"
            elif attr == "prix_m2":
                cell.number_format = "#,##0"
            elif attr == "surface":
                cell.number_format = "0.0"

    ws.freeze_panes = "A2"

    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer


# ── Endpoint ───────────────────────────────────────────────────────────────────
@router.get(
    "/excel",
    summary="Exporter des biens en fichier Excel",
    response_description="Fichier .xlsx à télécharger",
)
async def export_excel(
    ids: str = Query(
        ...,
        description="IDs des biens séparés par virgule (ex: 1,2,3)",
        min_length=1,
    ),
    db: AsyncSession = Depends(get_db),
):
    id_list = [int(i) for i in ids.split(",") if i.strip().isdigit()]
    if not id_list:
        raise HTTPException(status_code=422, detail="Aucun ID valide fourni.")
    if len(id_list) > 50:
        raise HTTPException(status_code=422, detail="Maximum 50 biens par export.")

    stmt  = select(Bien).where(Bien.id.in_(id_list))
    biens = list((await db.execute(stmt)).scalars().all())

    if not biens:
        raise HTTPException(status_code=404, detail="Aucun bien trouvé pour ces IDs.")

    buffer = _build_workbook(biens)

    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="export_biens.xlsx"'},
    )
