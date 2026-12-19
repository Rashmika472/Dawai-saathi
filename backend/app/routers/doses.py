from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db import get_db
from app.schemas import DoseConfirmRequest, DoseConfirmResponse
from app.services.doses import confirm_dose
from app.services.reminders import evaluate_reminders

router = APIRouter(prefix="/doses", tags=["doses"])


@router.post("/confirm", response_model=DoseConfirmResponse)
def confirm_dose_endpoint(payload: DoseConfirmRequest, db: Session = Depends(get_db)):
    try:
        return confirm_dose(
            db,
            medicine_id=payload.medicine_id,
            scheduled_slot=payload.scheduled_slot.strip(),
            confirmed=payload.confirmed,
            dose_date=payload.dose_date,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/tick")
def trigger_reminder_tick(at: datetime | None = None, db: Session = Depends(get_db)):
    return evaluate_reminders(db, now=at)