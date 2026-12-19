from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Medicine
from app.schemas import MedicineCreate, MedicineOut
from app.services.doses import seed_dose_events_for_date, to_medicine_out

router = APIRouter(prefix="/medicines", tags=["medicines"])


@router.get("", response_model=list[MedicineOut])
def list_medicines(db: Session = Depends(get_db)):
    meds = db.scalars(select(Medicine).order_by(Medicine.id)).all()
    return [to_medicine_out(m) for m in meds]


@router.post("", response_model=MedicineOut, status_code=status.HTTP_201_CREATED)
def create_medicine(payload: MedicineCreate, db: Session = Depends(get_db)):
    med = Medicine(
        name=payload.name.strip(),
        purpose=payload.purpose.strip(),
        look=payload.look.strip(),
        times=payload.times,
        food=payload.food.strip(),
        count=payload.count,
        is_new=True,
        low_alerted=False,
    )
    db.add(med)
    db.flush()
    seed_dose_events_for_date(db, med, datetime.now(timezone.utc).date())
    db.commit()
    db.refresh(med)
    return to_medicine_out(med)


@router.delete("/{medicine_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_medicine(medicine_id: int, db: Session = Depends(get_db)):
    med = db.get(Medicine, medicine_id)
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")
    db.delete(med)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)