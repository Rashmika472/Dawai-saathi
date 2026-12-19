from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import DoseEvent
from app.schemas import AdherenceSummaryOut, DailyAdherencePoint

router = APIRouter(prefix="/adherence", tags=["adherence"])


@router.get("", response_model=AdherenceSummaryOut)
def get_adherence_summary(
    days: int = Query(default=7, ge=1, le=90),
    db: Session = Depends(get_db),
):
    today = datetime.now(timezone.utc).date()
    start_date = today - timedelta(days=days - 1)

    events = db.scalars(
        select(DoseEvent).where(
            DoseEvent.dose_date >= start_date,
            DoseEvent.dose_date <= today,
        )
    ).all()

    by_day: dict = {}
    for offset in range(days):
        d = start_date + timedelta(days=offset)
        by_day[d] = {"total": 0, "taken": 0, "missed": 0, "pending": 0}

    for ev in events:
        bucket = by_day.get(ev.dose_date)
        if not bucket:
            continue
        bucket["total"] += 1
        if ev.status == "TAKEN":
            bucket["taken"] += 1
        elif ev.status == "MISSED":
            bucket["missed"] += 1
        else:
            bucket["pending"] += 1

    daily_points: list[DailyAdherencePoint] = []
    total_scheduled = 0
    total_taken = 0
    total_missed = 0
    total_pending = 0

    for d in sorted(by_day.keys()):
        b = by_day[d]
        pct = round((b["taken"] / b["total"]) * 100, 1) if b["total"] > 0 else 100.0
        daily_points.append(
            DailyAdherencePoint(
                date=d,
                total_scheduled=b["total"],
                taken=b["taken"],
                missed=b["missed"],
                pending=b["pending"],
                adherence_pct=pct,
            )
        )
        total_scheduled += b["total"]
        total_taken += b["taken"]
        total_missed += b["missed"]
        total_pending += b["pending"]

    overall_pct = round((total_taken / total_scheduled) * 100, 1) if total_scheduled > 0 else 100.0
    return AdherenceSummaryOut(
        days=days,
        total_scheduled=total_scheduled,
        taken=total_taken,
        missed=total_missed,
        pending=total_pending,
        adherence_pct=overall_pct,
        daily=daily_points,
    )