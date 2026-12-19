from fastapi import APIRouter, Depends, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import SymptomAlert
from app.schemas import SymptomAlertCreate, SymptomAlertOut

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.get("", response_model=list[SymptomAlertOut])
def list_alerts(db: Session = Depends(get_db)):
    return db.scalars(select(SymptomAlert).order_by(desc(SymptomAlert.id))).all()


@router.post("/symptom", response_model=SymptomAlertOut, status_code=status.HTTP_201_CREATED)
def create_symptom_alert(payload: SymptomAlertCreate, db: Session = Depends(get_db)):
    alert = SymptomAlert(
        category=payload.category.strip() or "symptom",
        text=payload.text.strip(),
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert