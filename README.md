<div align="center">

# 💊 Dawai Saathi

### A voice-first medication companion for elders, and a calm dashboard for the family who worries about them.

![React](https://img.shields.io/badge/React-TypeScript-3178C6?style=flat-square&logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.13-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Languages](https://img.shields.io/badge/Voice-EN_%7C_हिंदी_%7C_తెలుగు-orange?style=flat-square)
![Status](https://img.shields.io/badge/Status-Prototype-lightgrey?style=flat-square)

<img src="docs/screenshots/elder-view.png" width="88%" alt="Dawai Saathi elder view"/>

</div>

---

## The problem

An elderly person on five medicines a day has to remember what, when, and whether they already took it. Their family, often in another city, finds out something went wrong only after it already has.

Most reminder apps fail here for two reasons:

1. **They're built for the person who's comfortable with apps.** Small buttons, English-only menus and multi-step flows exclude exactly the people who need help most.
2. **They treat the patient and the caregiver as one user.** They aren't. One needs *simplicity*, the other needs *visibility*.

## The idea

Dawai Saathi gives each person their own experience over one shared source of truth.

| 👵 Elder | 👨‍👩‍👧 Family caregiver |
| --- | --- |
| Sees only today's medicines, in large type | Sees adherence at a glance |
| Says "I took it" in their own language | Gets flagged when doses are missed |
| Never navigates a menu | Tracks how many tablets are left |
| Can report a symptom by voice | Sees symptoms the elder reported |

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/family-view.png" alt="Family caregiver dashboard"/><br/>
      <sub><b>Caregiver dashboard</b><br/>Adherence, inventory and alerts in one place</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/hindi-voice.png" alt="Hindi voice check-in"/><br/>
      <sub><b>Hindi voice check-in</b><br/>Also available in English and Telugu</sub>
    </td>
  </tr>
</table>

---

## Features

**Elder view**
- Large, high-contrast daily schedule with clear taken / pending / missed states
- Voice check-ins in **English, Hindi and Telugu** via the Web Speech API
- Voice symptom reporting
- Empty and unrecognised transcripts are caught and the user is asked to try again, rather than silently logging nothing

**Family view**
- Per-medicine adherence status
- Inventory tracking so refills don't sneak up on anyone
- Caregiver-facing alerts for missed doses and reported symptoms

**Platform**
- FastAPI REST backend with PostgreSQL persistence
- SQLAlchemy models with Alembic migrations
- Health endpoint and Pytest suite
- One-command database setup via Docker Compose

---

## How a voice check-in works

```mermaid
sequenceDiagram
    participant E as 👵 Elder
    participant UI as React Frontend
    participant S as Web Speech API
    participant API as FastAPI
    participant DB as PostgreSQL
    participant F as 👨‍👩‍👧 Family Dashboard

    E->>UI: Taps mic, speaks in Hindi / Telugu / English
    UI->>S: Start recognition (selected language)
    S-->>UI: Transcript
    UI->>UI: Validate (reject empty transcript)
    UI->>API: Record check-in
    API->>DB: Persist status
    API-->>UI: Updated schedule
    F->>API: Fetch status
    API-->>F: Adherence, inventory, alerts
```

---

## Architecture

```mermaid
flowchart LR
    subgraph Client
      A[ElderView] --- C[React + TS + Tailwind]
      B[FamilyView] --- C
      C --> V[Web Speech API]
    end
    C -->|REST / JSON| API[FastAPI]
    API --> ORM[SQLAlchemy]
    ORM --> DB[(PostgreSQL)]
    M[Alembic] --> DB
    T[Pytest] --> API
```

| Layer | Tech | Why |
| --- | --- | --- |
| UI | React, TypeScript, Vite, Tailwind | Fast iteration, typed components, responsive by default |
| Voice | Web Speech API | No extra service or API key for a prototype |
| API | FastAPI | Typed request/response models and auto-generated docs |
| Data | PostgreSQL, SQLAlchemy, Alembic | Relational fit for patients, medicines and logs; versioned schema |
| Dev | Docker Compose, Pytest | Reproducible local DB, backend regression tests |

---

## Design decisions

- **Two views, not one with toggles.** Caregiver controls on the elder's screen are clutter at best and an accidental-tap hazard at worst.
- **Voice over typing.** For many elders, speaking in their mother tongue is the lowest-friction interface there is.
- **Fail loudly on bad input.** In a medication context, a silently dropped check-in is worse than an error. Empty transcripts are rejected explicitly.
- **Prototype scope.** This supports adherence. It does not recommend doses, interpret symptoms or replace medical advice.

---

## Getting started

**Prerequisites:** Python 3.13, Node.js + npm, Docker Desktop, Git

```bash
git clone https://github.com/Rashmika472/Dawai-saathi.git
cd Dawai-saathi
docker compose up -d        # start PostgreSQL
```

**Backend**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item ..\.env.example .env     # then edit DB settings if needed
uvicorn app.main:app --reload --port 8000
```

Health check: http://127.0.0.1:8000/health · API docs: http://127.0.0.1:8000/docs

**Frontend** (new terminal)

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in **Chrome**. Speech recognition support varies by browser, language and device.

**Tests**

```bash
cd backend
python -m pytest
```

---

## Project structure

```text
dawai-saathi/
├── backend/
│   ├── alembic/versions/      # schema migrations
│   ├── app/
│   │   ├── main.py            # FastAPI entrypoint
│   │   ├── models/            # SQLAlchemy models
│   │   └── routes/            # API routes
│   ├── tests/
│   ├── requirements.txt
│   └── seed.py                # demo data
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── ElderView.tsx
│       │   └── FamilyView.tsx
│       ├── api.ts
│       └── App.tsx
├── docs/screenshots/
├── docker-compose.yml
└── .env.example
```

---

## Known limitations

Being upfront about what this prototype doesn't do yet:

- No push or SMS reminders; the elder has to open the app
- Authentication and role-based access are minimal, so it's not ready for real patient data
- Speech recognition depends on the browser (Chrome recommended) and needs a connection
- Not yet tested with elderly users in the field

## Roadmap

- [ ] Reminder notifications (push / WhatsApp / SMS)
- [ ] Authentication and role-based access control
- [ ] Refill reminders and caregiver notification preferences
- [ ] Adherence analytics over time
- [ ] More Indian languages and offline-tolerant voice
- [ ] Usability testing with real elders and caregivers

---

## Disclaimer

Dawai Saathi is a medication **adherence support prototype**. It is not a diagnostic or treatment tool. Medication decisions should always follow the advice of a qualified healthcare professional.

## Author

**Rashmika Parthagunta**, CSE undergraduate building human-centered products across technology, healthcare and design.
[GitHub: @Rashmika472](https://github.com/Rashmika472)
