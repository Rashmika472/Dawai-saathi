from datetime import datetime, timedelta
from app.db import SessionLocal
from app import models

def seed():
    db = SessionLocal()
    try:
        # Skip if already seeded
        if db.query(models.Medicine).count() >= 4:
            print("Database already has sample data.")
            return

        meds = [
            models.Medicine(
                name="Metformin 500 mg",
                purpose="Blood Sugar",
                look="white round tablet",
                times=["08:00", "20:00"],
                food="after food",
                count=24,
                is_new=False,
            ),
            models.Medicine(
                name="Amlodipine 5 mg",
                purpose="Blood Pressure",
                look="blue oval tablet",
                times=["09:00"],
                food="before food",
                count=4,  # Triggers low-stock warning
                is_new=False,
            ),
            models.Medicine(
                name="Atorvastatin 10 mg",
                purpose="Cholesterol",
                look="yellow capsule",
                times=["21:00"],
                food="after food",
                count=18,
                is_new=False,
            ),
            models.Medicine(
                name="Vitamin D3",
                purpose="Bone Health",
                look="pink round tablet",
                times=["13:00"],
                food="with food",
                count=12,
                is_new=False,
            ),
        ]

        db.add_all(meds)
        db.commit()
        print("Seeded 4 sample medicines successfully!")
    finally:
        db.close()

if __name__ == "__main__":
    seed()