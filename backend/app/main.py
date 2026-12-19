import asyncio
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import SessionLocal, get_db
from app.routers import adherence, alerts, dialog, doses, medicines
from app.services.reminders import evaluate_reminders


async def _reminder_loop() -> None:
    while True:
        db = SessionLocal()
        try:
            evaluate_reminders(db)
        except Exception:
            db.rollback()
        finally:
            db.close()
        await asyncio.sleep(60)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    task = asyncio.create_task(_reminder_loop())
    try:
        yield
    finally:
        task.cancel()


app = FastAPI(title="Dawai Saathi API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(medicines.router)
app.include_router(doses.router)
app.include_router(alerts.router)
app.include_router(dialog.router)
app.include_router(adherence.router)


@app.get("/health")
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ok", "db": "reachable"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Database unreachable: {exc}")