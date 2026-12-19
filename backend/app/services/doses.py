from datetime import date, datetime, timezone
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import DoseEvent, Medicine, SymptomAlert


LOW_STOCK_DAYS_THRESHOLD = 5


def compute_days_remaining(count: int, times: list[str]) -> int:
    doses_per_day = max(1, len(times))
    return max(0, count // doses_per_day)


def to_medicine_out(med: Medicine) -> dict:
    return {
        "id": med.id,
        "name": med.name,
        "purpose": med.purpose,
        "look": med.look,
        "times": med.times,
        "food": med.food,
        "count": med.count,
        "days_remaining": compute_days_remaining(med.count, med.times),
        "is_new": med.is_new,
        "low_alerted": med.low_alerted,
        "created_at": med.created_at,
    }


def seed_dose_events_for_date(db: Session, med: Medicine, target_date: date) -> None:
    existing_slots = set(
        db.scalars(
            select(DoseEvent.scheduled_slot).where(
                DoseEvent.medicine_id == med.id,
                DoseEvent.dose_date == target_date,
            )
        ).all()
    )
    for slot in med.times:
        if slot not in existing_slots:
            db.add(
                DoseEvent(
                    medicine_id=med.id,
                    dose_date=target_date,
                    scheduled_slot=slot,
                    status="PENDING",
                )
            )


def confirm_dose(
    db: Session,
    *,
    medicine_id: int,
    scheduled_slot: str,
    confirmed: bool,
    dose_date: date | None = None,
) -> dict:
    med = db.get(Medicine, medicine_id)
    if not med:
        raise LookupError(f"Medicine {medicine_id} not found")

    target_date = dose_date or datetime.now(timezone.utc).date()

    if not confirmed:
        return {
            "status": "confirmation_required",
            "message": f"Please confirm before logging {med.name} for {scheduled_slot}.",
            "medicine_id": med.id,
            "scheduled_slot": scheduled_slot,
            "dose_date": target_date,
            "remaining_count": med.count,
            "days_remaining": compute_days_remaining(med.count, med.times),
            "low_stock_alert": False,
            "double_dose_blocked": False,
        }

    already_taken = db.scalar(
        select(DoseEvent).where(
            DoseEvent.medicine_id == med.id,
            DoseEvent.dose_date == target_date,
            DoseEvent.scheduled_slot == scheduled_slot,
            DoseEvent.status == "TAKEN",
        )
    )
    if already_taken:
        db.add(
            SymptomAlert(
                category="double_dose_attempt",
                text=f"Blocked repeat confirmation for {med.name} ({scheduled_slot} on {target_date.isoformat()}).",
            )
        )
        db.commit()
        return {
            "status": "double_dose_blocked",
            "message": f"{med.name} for {scheduled_slot} is already recorded as taken today.",
            "medicine_id": med.id,
            "scheduled_slot": scheduled_slot,
            "dose_date": target_date,
            "remaining_count": med.count,
            "days_remaining": compute_days_remaining(med.count, med.times),
            "low_stock_alert": False,
            "double_dose_blocked": True,
        }

    event = db.scalar(
        select(DoseEvent).where(
            DoseEvent.medicine_id == med.id,
            DoseEvent.dose_date == target_date,
            DoseEvent.scheduled_slot == scheduled_slot,
        )
    )
    if not event:
        event = DoseEvent(
            medicine_id=med.id,
            dose_date=target_date,
            scheduled_slot=scheduled_slot,
            status="PENDING",
        )
        db.add(event)

    event.status = "TAKEN"
    event.confirmed_at = datetime.now(timezone.utc)
    med.count = max(0, med.count - 1)

    days_left = compute_days_remaining(med.count, med.times)
    low_stock_alert = False
    if days_left <= LOW_STOCK_DAYS_THRESHOLD and not med.low_alerted:
        med.low_alerted = True
        low_stock_alert = True
        db.add(
            SymptomAlert(
                category="low_stock",
                text=f"Refill needed: {med.name} has about {days_left} day(s) of tablets left ({med.count} remaining).",
            )
        )

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        db.add(
            SymptomAlert(
                category="double_dose_attempt",
                text=f"Blocked concurrent repeat confirmation for {med.name} ({scheduled_slot} on {target_date.isoformat()}).",
            )
        )
        db.commit()
        db.refresh(med)
        return {
            "status": "double_dose_blocked",
            "message": f"{med.name} for {scheduled_slot} is already recorded as taken today.",
            "medicine_id": med.id,
            "scheduled_slot": scheduled_slot,
            "dose_date": target_date,
            "remaining_count": med.count,
            "days_remaining": compute_days_remaining(med.count, med.times),
            "low_stock_alert": False,
            "double_dose_blocked": True,
        }

    db.refresh(med)
    return {
        "status": "taken",
        "message": f"Logged {med.name} for {scheduled_slot}.",
        "medicine_id": med.id,
        "scheduled_slot": scheduled_slot,
        "dose_date": target_date,
        "remaining_count": med.count,
        "days_remaining": days_left,
        "low_stock_alert": low_stock_alert,
        "double_dose_blocked": False,
    }