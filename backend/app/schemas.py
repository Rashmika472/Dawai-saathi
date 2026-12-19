from datetime import date, datetime
import re
from pydantic import BaseModel, ConfigDict, Field, field_validator


TIME_PATTERN = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")


class MedicineCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    purpose: str = Field(..., min_length=1, max_length=60)
    look: str = Field(default="", max_length=120)
    times: list[str] = Field(..., min_length=1)
    food: str = Field(default="after food", max_length=40)
    count: int = Field(..., ge=0)

    @field_validator("times")
    @classmethod
    def validate_times(cls, value: list[str]) -> list[str]:
        cleaned: list[str] = []
        for slot in value:
            s = slot.strip()
            if not TIME_PATTERN.match(s):
                raise ValueError(f"Invalid HH:MM time slot: {slot}")
            cleaned.append(s)
        return cleaned


class MedicineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    purpose: str
    look: str
    times: list[str]
    food: str
    count: int
    days_remaining: int
    is_new: bool
    low_alerted: bool
    created_at: datetime


class DoseConfirmRequest(BaseModel):
    medicine_id: int
    scheduled_slot: str
    dose_date: date | None = None
    confirmed: bool = False


class DoseConfirmResponse(BaseModel):
    status: str
    message: str
    medicine_id: int
    scheduled_slot: str
    dose_date: date
    remaining_count: int
    days_remaining: int
    low_stock_alert: bool = False
    double_dose_blocked: bool = False


class SymptomAlertCreate(BaseModel):
    text: str = Field(..., min_length=1)
    category: str = Field(default="symptom", max_length=40)


class SymptomAlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    category: str
    text: str
    created_at: datetime

class DialogRequest(BaseModel):
    utterance: str = Field(..., min_length=1)
    lang: str = Field(default="en", pattern="^(en|hi|te)$")
    pending_medicine_id: int | None = None
    pending_slot: str | None = None


class DialogResponse(BaseModel):
    intent: str
    reply: str
    lang: str
    action_taken: str | None = None
    pending_medicine_id: int | None = None
    pending_slot: str | None = None
    data: dict | None = None


class DailyAdherencePoint(BaseModel):
    date: date
    total_scheduled: int
    taken: int
    missed: int
    pending: int
    adherence_pct: float


class AdherenceSummaryOut(BaseModel):
    days: int
    total_scheduled: int
    taken: int
    missed: int
    pending: int
    adherence_pct: float
    daily: list[DailyAdherencePoint]