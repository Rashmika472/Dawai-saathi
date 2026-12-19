from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import DoseEvent, Medicine, SymptomAlert
from app.services.doses import compute_days_remaining, confirm_dose, seed_dose_events_for_date


CONFIRM_WORDS = {
    "yes", "yeah", "yep", "taken", "done", "ok", "okay", "confirm",
    "haan", "ha", "liya", "le liya", "kha liya", "हाँ", "हां", "लिया", "ले लिया",
    "avunu", "vesukunna", "vesukonnanu", "అవును", "వేసుకున్నా", "వేసుకున్నాను",
}

SYMPTOM_WORDS = {
    "dizzy", "dizziness", "pain", "headache", "nausea", "vomit", "vomiting",
    "weak", "weakness", "fever", "blurry", "chest", "breath", "unwell", "sick",
    "chakkar", "dard", "bukhar", "kamzori", "ulti", "चक्कर", "दर्द", "बुखार",
    "kallu tirugutunnayi", "noppi", "jwaram", "కళ్ళు తిరుగుతున్నాయి", "నొప్పి", "జ్వరం",
}

STOCK_WORDS = {
    "stock", "left", "remaining", "count", "refill", "tablets", "pills",
    "kitni", "bachi", "goli", "कितनी", "बची", "गोली",
    "enni", "migilayi", "ఎన్ని", "మిగిలాయి",
}

NEXT_DOSE_WORDS = {
    "next", "schedule", "today", "due", "which", "when", "what",
    "agli", "kab", "kaun", "aaj", "अगली", "कब", "कौन", "आज",
    "taruvata", "eppudu", "enti", "eroju", "mandulu", "తరువాత", "ఎప్పుడు", "ఏంటి", "ఈరోజు", "మందులు",
}


def _localized(lang: str, en: str, hi: str, te: str) -> str:
    if lang == "hi":
        return hi
    if lang == "te":
        return te
    return en


def resolve_utterance(
    db: Session,
    *,
    utterance: str,
    lang: str = "en",
    pending_medicine_id: int | None = None,
    pending_slot: str | None = None,
) -> dict:
    cleaned = utterance.strip()
    lowered = cleaned.lower()
    tokens = set(lowered.replace("?", "").replace(".", "").replace(",", "").split())
    today = datetime.now(timezone.utc).date()

    # 1. Confirm a pending reminder if the user says yes/taken
    if pending_medicine_id is not None and pending_slot and (tokens & CONFIRM_WORDS or any(w in lowered for w in CONFIRM_WORDS)):
        result = confirm_dose(
            db,
            medicine_id=pending_medicine_id,
            scheduled_slot=pending_slot,
            confirmed=True,
            dose_date=today,
        )
        if result["double_dose_blocked"]:
            reply = _localized(
                lang,
                f"You already took that dose for {pending_slot} today. Do not take another one.",
                f"आप {pending_slot} की यह दवा आज पहले ही ले चुके हैं। दोबारा न लें।",
                f"మీరు {pending_slot} మందు ఈరోజు ఇప్పటికే వేసుకున్నారు. మళ్ళీ వేసుకోవద్దు.",
            )
            return {
                "intent": "confirm_dose",
                "reply": reply,
                "lang": lang,
                "action_taken": "double_dose_blocked",
                "data": result,
            }

        reply = _localized(
            lang,
            f"Recorded! You have {result['remaining_count']} tablets left ({result['days_remaining']} days).",
            f"दर्ज कर लिया गया है। अब {result['remaining_count']} गोलियां बाकी हैं ({result['days_remaining']} दिन)।",
            f"నమోదు చేశాను. ఇంకా {result['remaining_count']} మాత్రలు మిగిలి ఉన్నాయి ({result['days_remaining']} రోజులు).",
        )
        return {
            "intent": "confirm_dose",
            "reply": reply,
            "lang": lang,
            "action_taken": "dose_confirmed",
            "data": result,
        }

    # 2. Symptom reporting -> immediately alert caregiver
    if tokens & SYMPTOM_WORDS or any(w in lowered for w in SYMPTOM_WORDS):
        alert = SymptomAlert(category="symptom", text=f"[{lang.upper()}] {cleaned}")
        db.add(alert)
        db.commit()
        db.refresh(alert)
        reply = _localized(
            lang,
            "I have notified your caregiver about how you are feeling. Please sit down and rest.",
            "मैंने आपकी तबीयत के बारे में आपके परिवार को सूचना भेज दी है। कृपया बैठकर आराम करें।",
            "మీ ఆరోగ్య పరిస్థితి గురించి మీ సంరక్షకులకు తెలియజేశాను. దయచేసి కూర్చుని విశ్రాంతి తీసుకోండి.",
        )
        return {
            "intent": "report_symptom",
            "reply": reply,
            "lang": lang,
            "action_taken": "symptom_alert_created",
            "data": {"alert_id": alert.id},
        }

    # 3. Stock / refill inquiry
    if tokens & STOCK_WORDS or any(w in lowered for w in STOCK_WORDS):
        meds = db.scalars(select(Medicine).order_by(Medicine.id)).all()
        if not meds:
            reply = _localized(
                lang,
                "No medicines are currently registered.",
                "अभी कोई दवा दर्ज नहीं है।",
                "ప్రస్తుతం ఏ మందులు నమోదు కాలేదు.",
            )
            return {"intent": "check_stock", "reply": reply, "lang": lang, "data": {"items": []}}

        summary_parts = []
        items = []
        for m in meds:
            days = compute_days_remaining(m.count, m.times)
            summary_parts.append(f"{m.name}: {m.count} left ({days}d)")
            items.append({"id": m.id, "name": m.name, "count": m.count, "days_remaining": days})

        joined = "; ".join(summary_parts)
        reply = _localized(
            lang,
            f"Remaining stock — {joined}.",
            f"बची हुई दवाइयां — {joined}।",
            f"మిగిలిన మందుల వివరాలు — {joined}.",
        )
        return {"intent": "check_stock", "reply": reply, "lang": lang, "data": {"items": items}}

    # 4. Next due dose inquiry (or default helpful lookup)
    if tokens & NEXT_DOSE_WORDS or any(w in lowered for w in NEXT_DOSE_WORDS):
        meds = db.scalars(select(Medicine).order_by(Medicine.id)).all()
        for m in meds:
            seed_dose_events_for_date(db, m, today)
        db.commit()

        next_event = db.scalar(
            select(DoseEvent)
            .where(DoseEvent.dose_date == today, DoseEvent.status == "PENDING")
            .order_by(DoseEvent.scheduled_slot, DoseEvent.id)
        )
        if not next_event:
            reply = _localized(
                lang,
                "All scheduled doses for today are complete.",
                "आज की सभी निर्धारित दवाइयां पूरी हो चुकी हैं।",
                "ఈరోజు వేసుకోవాల్సిన అన్ని మందులు పూర్తయ్యాయి.",
            )
            return {"intent": "next_dose", "reply": reply, "lang": lang}

        med = next_event.medicine
        reply = _localized(
            lang,
            f"Your next medicine is {med.name} ({med.look or med.purpose}) at {next_event.scheduled_slot}, {med.food}.",
            f"आपकी अगली दवा {med.name} ({med.look or med.purpose}) {next_event.scheduled_slot} बजे, {med.food} है।",
            f"మీ తదుపరి మందు {med.name} ({med.look or med.purpose}) {next_event.scheduled_slot} గంటలకు, {med.food} వేసుకోవాలి.",
        )
        return {
            "intent": "next_dose",
            "reply": reply,
            "lang": lang,
            "pending_medicine_id": med.id,
            "pending_slot": next_event.scheduled_slot,
            "data": {
                "medicine_id": med.id,
                "name": med.name,
                "scheduled_slot": next_event.scheduled_slot,
                "food": med.food,
            },
        }

    # 5. Fallback guidance
    reply = _localized(
        lang,
        "You can ask about your next medicine, tablet stock, confirm a dose, or tell me if you feel unwell.",
        "आप अगली दवा, बची हुई गोलियों, दवा लेने की पुष्टि, या अपनी तबीयत के बारे में बता सकते हैं।",
        "మీరు తదుపరి మందు, మిగిలిన మాత్రలు, మందు వేసుకున్నట్లు నిర్ధారణ, లేదా మీ ఆరోగ్యం గురించి చెప్పవచ్చు.",
    )
    return {"intent": "fallback", "reply": reply, "lang": lang}