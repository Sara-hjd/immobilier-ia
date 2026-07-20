import asyncio
import sys
sys.path.insert(0, '.')
from app.database import AsyncSessionLocal
from sqlalchemy import text

async def show():
    async with AsyncSessionLocal() as db:
        total = (await db.execute(text("SELECT COUNT(*) FROM biens"))).scalar()
        print(f"\nTOTAL BIENS EN BASE : {total}\n")

        print("=" * 60)
        print("PAR VILLE (top 20)")
        print("=" * 60)
        rows = (await db.execute(text("""
            SELECT ville, COUNT(*) as nb,
                   ROUND(AVG(prix)::numeric, 0) as prix_moy,
                   ROUND(AVG(surface)::numeric, 0) as surf_moy
            FROM biens WHERE prix IS NOT NULL
            GROUP BY ville ORDER BY nb DESC LIMIT 20
        """))).fetchall()
        for r in rows:
            print(f"  {r[0]:<45} {r[1]:>4} biens | prix moy: {r[2]:>12} DH | surf: {r[3]}m²")

        print()
        print("=" * 60)
        print("PAR TYPE DE BIEN")
        print("=" * 60)
        rows = (await db.execute(text("""
            SELECT type_bien, COUNT(*) as nb,
                   ROUND(AVG(prix)::numeric, 0) as prix_moy
            FROM biens GROUP BY type_bien ORDER BY nb DESC
        """))).fetchall()
        for r in rows:
            print(f"  {r[0]:<25} {r[1]:>4} biens | prix moy: {r[2]} DH")

        print()
        print("=" * 60)
        print("PAR TRANSACTION")
        print("=" * 60)
        rows = (await db.execute(text("""
            SELECT type_transaction, COUNT(*) FROM biens GROUP BY type_transaction
        """))).fetchall()
        for r in rows:
            print(f"  {r[0]:<15} {r[1]:>4} biens")

        print()
        print("=" * 60)
        print("PHOTOS")
        print("=" * 60)
        nb_photos = (await db.execute(text(
            "SELECT COUNT(*) FROM biens WHERE photo_principale IS NOT NULL"
        ))).scalar()
        print(f"  Biens avec photo : {nb_photos} / {total}")

        print()
        print("=" * 60)
        print("5 DERNIERS BIENS INSERES")
        print("=" * 60)
        rows = (await db.execute(text("""
            SELECT titre, ville, type_bien, prix, surface, photo_principale
            FROM biens ORDER BY date_import DESC LIMIT 5
        """))).fetchall()
        for r in rows:
            print(f"  [{r[2].upper()}] {r[0][:60]}")
            print(f"    {r[1]} | {r[3]} DH | {r[4]}m²")
            print(f"    Photo: {r[5] or 'Aucune'}")
            print()

asyncio.run(show())
