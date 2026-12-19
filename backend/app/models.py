from datetime import date, datetime, timezone
from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Index, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def utcnow():
    return datetime.now(timezone.utc)


class Medicine(Base):
    __tablename__ = "medicines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    purpose: Mapped[str] = mapped_column(String(60), nullable=False)
    look: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    times: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    food: Mapped[str] = mapped_column(String(40), default="after food", nullable=False)
    count: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    is_new: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    low_alerted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    doses: Mapped[list["DoseEvent"]] = relationship(back_populates="medicine", cascade="all, delete-orphan")


class DoseEvent(Base):
    __tablename__ = "dose_events"
    __table_args__ = (
        Index(
            "uq_confirmed_dose_slot",
            "medicine_id",
            "dose_date",
            "scheduled_slot",
            unique=True,
            postgresql_where=Text("status = 'TAKEN'"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False)
    dose_date: Mapped[date] = mapped_column(Date, nullable=False)
    scheduled_slot: Mapped[str] = mapped_column(String(10), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="PENDING", nullable=False)
    reminder_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_reminded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    medicine: Mapped["Medicine"] = relationship(back_populates="doses")


class SymptomAlert(Base):
    __tablename__ = "symptom_alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)