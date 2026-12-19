from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.schemas import DialogRequest, DialogResponse
from app.services.dialog import resolve_utterance

router = APIRouter(prefix="/dialog", tags=["dialog"])


@router.post("/resolve", response_model=DialogResponse)
def resolve_dialog_endpoint(payload: DialogRequest, db: Session = Depends(get_db)):
    return resolve_utterance(
        db,
        utterance=payload.utterance,
        lang=payload.lang,
        pending_medicine_id=payload.pending_medicine_id,
        pending_slot=payload.pending_slot,
    )