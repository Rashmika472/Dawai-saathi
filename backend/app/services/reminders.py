from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import DoseEvent, Medicine, SymptomAlert
from app.services.doses import seed_dose_events_for_date

REMINDER_INTERVAL_MINUTES = 10
MAX_REMINDERS = 3


def _slot_due_datetime(target_date, slot_hhmm: str, tzinfo) -> datetime:
    hour, minute = map(int, slot_hhmm.split(":"))
    return datetime(
        target_date.year,
        target_date.month,
        target_date.day,
        hour,
        minute,
        tzinfo=tzinfo,
    )


def evaluate_reminders(db: Session, now: datetime | None = None) -> dict:
    current = now or datetime.now(timezone.utc)
    if current.tzinfo is None:
        current = current.replace(tzinfo=timezone.utc)
    today = current.date()

    medicines = db.scalars(select(Medicine).order_by(Medicine.id)).all()
    new_medicines: list[dict] = []
    due_reminders: list[dict] = []
    escalated_missed: list[dict] = []

    for med in medicines:
        seed_dose_events_for_date(db, med, today)
        if med.is_new:
            new_medicines.append(
                {
                    "medicine_id": med.id,
                    "name": med.name,
                    "purpose": med.purpose,
                    "look": med.look,
                    "food": med.food,
                }
            )
            med.is_new = False

    db.flush()

    pending_events = db.scalars(
        select(DoseEvent).where(
            DoseEvent.dose_date == today,
            DoseEvent.status == "PENDING",
        )
    ).all()

    for event in pending_events:
        due_at = _slot_due_datetime(today, event.scheduled_slot, current.tzinfo)
        if current < due_at:
            continue

        med = event.medicine
        if event.reminder_count == 0:
            event.reminder_count = 1
            event.last_reminded_at = current
            due_reminders.append(
                {
                    "dose_event_id": event.id,
                    "medicine_id": med.id,
                    "name": med.name,
                    "scheduled_slot": event.scheduled_slot,
                    "attempt": event.reminder_count,
                    "food": med.food,
                    "look": med.look,
                }
            )
        elif event.last_reminded_at and (current - event.last_reminded_at) >= timedelta(minutes=REMINDER_INTERVAL_MINUTES):
            if event.reminder_count < MAX_REMINDERS:
                event.reminder_count += 1
                event.last_reminded_at = current
                due_reminders.append(
                    {
                        "dose_event_id": event.id,
                        "medicine_id": med.id,
                        "name": med.name,
                        "scheduled_slot": event.scheduled_slot,
                        "attempt": event.reminder_count,
                        "food": med.food,
                        "look": med.look,
                    }
                )
            else:
                event.status = "MISSED"
                alert_text = (
                    f"Missed dose: {med.name} ({event.scheduled_slot} on {today.isoformat()}) "
                    f"was not confirmed after {MAX_REMINDERS} reminders."
                )
                db.add(SymptomAlert(category="missed_dose", text=alert_text))
                escalated_missed.append(
                    {
                        "dose_event_id": event.id,
                        "medicine_id": med.id,
                        "name": med.name,
                        "scheduled_slot": event.scheduled_slot,
                    }
                )

    db.commit()
    return {
        "checked_at": current.isoformat(),
        "new_medicines": new_medicines,
        "due_reminders": due_reminders,
        "escalated_missed": escalated_missed,
    }