from datetime import date
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, delete
from sqlalchemy.orm import sessionmaker

from app.config import settings
from app.db import Base, get_db
from app.main import app
from app.models import DoseEvent, Medicine, SymptomAlert


engine = create_engine(settings.database_url, pool_pre_ping=True)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(autouse=True)
def clean_tables():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        db.execute(delete(DoseEvent))
        db.execute(delete(Medicine))
        db.execute(delete(SymptomAlert))
        db.commit()
    finally:
        db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    yield
    app.dependency_overrides.clear()


client = TestClient(app)


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "db": "reachable"}


def test_create_list_and_delete_medicine():
    create_res = client.post(
        "/medicines",
        json={
            "name": "Metformin 500 mg",
            "purpose": "sugar",
            "look": "white round",
            "times": ["08:00", "20:00"],
            "food": "after food",
            "count": 20,
        },
    )
    assert create_res.status_code == 201
    med = create_res.json()
    assert med["name"] == "Metformin 500 mg"
    assert med["days_remaining"] == 10
    assert med["is_new"] is True

    list_res = client.get("/medicines")
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    del_res = client.delete(f"/medicines/{med['id']}")
    assert del_res.status_code == 204
    assert client.get("/medicines").json() == []


def test_confirm_dose_low_stock_and_double_dose_guard():
    med = client.post(
        "/medicines",
        json={
            "name": "Amlodipine 5 mg",
            "purpose": "blood pressure",
            "look": "pink oval",
            "times": ["09:00"],
            "food": "before food",
            "count": 6,
        },
    ).json()

    # Unconfirmed request should not decrement stock
    unconfirmed = client.post(
        "/doses/confirm",
        json={
            "medicine_id": med["id"],
            "scheduled_slot": "09:00",
            "dose_date": date.today().isoformat(),
            "confirmed": False,
        },
    )
    assert unconfirmed.status_code == 200
    assert unconfirmed.json()["status"] == "confirmation_required"
    assert unconfirmed.json()["remaining_count"] == 6

    # First confirmed dose decrements to 5 (<= 5 days -> triggers low stock alert)
    taken = client.post(
        "/doses/confirm",
        json={
            "medicine_id": med["id"],
            "scheduled_slot": "09:00",
            "dose_date": date.today().isoformat(),
            "confirmed": True,
        },
    )
    assert taken.status_code == 200
    taken_body = taken.json()
    assert taken_body["status"] == "taken"
    assert taken_body["remaining_count"] == 5
    assert taken_body["days_remaining"] == 5
    assert taken_body["low_stock_alert"] is True

    # Repeat confirmation for the same slot is blocked and logs an alert
    repeat = client.post(
        "/doses/confirm",
        json={
            "medicine_id": med["id"],
            "scheduled_slot": "09:00",
            "dose_date": date.today().isoformat(),
            "confirmed": True,
        },
    )
    assert repeat.status_code == 200
    repeat_body = repeat.json()
    assert repeat_body["status"] == "double_dose_blocked"
    assert repeat_body["double_dose_blocked"] is True
    assert repeat_body["remaining_count"] == 5

    alerts = client.get("/alerts").json()
    categories = {a["category"] for a in alerts}
    assert "low_stock" in categories
    assert "double_dose_attempt" in categories


def test_symptom_alert_creation():
    res = client.post(
        "/alerts/symptom",
        json={"category": "symptom", "text": "Feeling dizzy after dose"},
    )
    assert res.status_code == 201
    assert res.json()["category"] == "symptom"

    alerts = client.get("/alerts").json()
    assert len(alerts) == 1
    assert alerts[0]["text"] == "Feeling dizzy after dose"


def test_reminder_worker_and_missed_dose_escalation():
    med = client.post(
        "/medicines",
        json={
            "name": "Telmisartan 40 mg",
            "purpose": "blood pressure",
            "look": "white oblong",
            "times": ["08:00"],
            "food": "before food",
            "count": 30,
        },
    ).json()

    today_str = date.today().isoformat()

    # Tick 1 at 08:00 -> announces new medicine and fires reminder #1
    t1 = client.post(f"/doses/tick?at={today_str}T08:00:00Z").json()
    assert len(t1["new_medicines"]) == 1
    assert t1["new_medicines"][0]["medicine_id"] == med["id"]
    assert len(t1["due_reminders"]) == 1
    assert t1["due_reminders"][0]["attempt"] == 1

    # Tick 2 at 08:10 -> reminder #2 (and is_new is no longer repeated)
    t2 = client.post(f"/doses/tick?at={today_str}T08:10:00Z").json()
    assert t2["new_medicines"] == []
    assert t2["due_reminders"][0]["attempt"] == 2

    # Tick 3 at 08:20 -> reminder #3
    t3 = client.post(f"/doses/tick?at={today_str}T08:20:00Z").json()
    assert t3["due_reminders"][0]["attempt"] == 3

    # Tick 4 at 08:30 -> escalates to MISSED and creates caregiver alert
    t4 = client.post(f"/doses/tick?at={today_str}T08:30:00Z").json()
    assert len(t4["escalated_missed"]) == 1
    assert t4["escalated_missed"][0]["medicine_id"] == med["id"]

    alerts = client.get("/alerts").json()
    assert any(a["category"] == "missed_dose" for a in alerts)


def test_multilingual_dialog_and_adherence_summary():
    med = client.post(
        "/medicines",
        json={
            "name": "Metformin 500 mg",
            "purpose": "sugar",
            "look": "white round",
            "times": ["08:00"],
            "food": "after food",
            "count": 14,
        },
    ).json()

    # 1. Ask for next dose in Telugu -> returns pending context
    next_res = client.post(
        "/dialog/resolve",
        json={"utterance": "eroju na mandulu enti", "lang": "te"},
    )
    assert next_res.status_code == 200
    next_body = next_res.json()
    assert next_body["intent"] == "next_dose"
    assert next_body["pending_medicine_id"] == med["id"]
    assert next_body["pending_slot"] == "08:00"

    # 2. Confirm dose in Telugu using pending context
    confirm_res = client.post(
        "/dialog/resolve",
        json={
            "utterance": "avunu vesukunna",
            "lang": "te",
            "pending_medicine_id": next_body["pending_medicine_id"],
            "pending_slot": next_body["pending_slot"],
        },
    )
    assert confirm_res.status_code == 200
    assert confirm_res.json()["action_taken"] == "dose_confirmed"

    # 3. Report symptom in Hindi -> logs caregiver alert
    sym_res = client.post(
        "/dialog/resolve",
        json={"utterance": "mujhe chakkar aa raha hai", "lang": "hi"},
    )
    assert sym_res.status_code == 200
    assert sym_res.json()["intent"] == "report_symptom"

    # 4. Verify 7-day adherence summary reflects 1/1 taken (100%)
    adh_res = client.get("/adherence?days=7")
    assert adh_res.status_code == 200
    adh = adh_res.json()
    assert adh["taken"] == 1
    assert adh["total_scheduled"] == 1
    assert adh["adherence_pct"] == 100.0