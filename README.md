# SentinelAI — AI-Powered Emergency Dispatch Intelligence

> **Amazon Nova Hackathon Submission** | Real-time emergency response coordination powered by Amazon Nova Sonic, Nova Lite, and Amazon Titan Embeddings

---

## The Problem

When someone calls 911, every second counts. Traditional emergency dispatch systems rely on human operators to relay information to multiple response teams — fire, EMS, police — each needing different facts from the same chaotic call. Critical details get lost in translation, responders arrive without context, and the caller is left alone with no guidance while waiting.

**SentinelAI solves this.** It acts as an AI co-pilot for emergency dispatch: it listens to the caller via voice, conducts intelligent triage, generates role-specific intelligence briefs for every responder team simultaneously, and guides the bystander in real-time — all powered by Amazon Nova.

---

## What SentinelAI Does

```
Caller dials in → Nova Sonic voice triage → Nova Lite analysis → Role-specific briefs → Responders briefed before arrival
```

1. **Caller speaks** — Nova Sonic conducts a real-time voice triage conversation, asking targeted questions about the emergency
2. **AI classifies** — Nova Lite classifies the incident type, severity, and probable cause from the transcript
3. **RAG context** — Amazon Titan Embed retrieves the most relevant emergency protocol from a 15-document knowledge base
4. **Briefs generated** — Nova Lite generates separate pre-arrival intelligence for Fire Brigade, EMS/Ambulance, and Police
5. **Everyone acts** — Responders see live intelligence on their dashboards; the caller gets spoken bystander instructions

---

## Amazon Nova Integration

SentinelAI is built around three Amazon Nova services:

| Service | Model | Use Case |
|---|---|---|
| **Nova Sonic** | `amazon.nova-sonic-v1:0` | Real-time bidirectional voice triage with the caller |
| **Nova Lite** | `amazon.nova-2-lite-v1:0` | Incident classification, triage Q&A, responder brief generation, image analysis |
| **Titan Embed Text v2** | `amazon.titan-embed-text-v2:0` | RAG vector search over 15 emergency protocol documents |

### Nova Sonic — Built From Scratch

Nova Sonic's `InvokeModelWithBidirectionalStream` API requires HTTP/2 bidirectional streaming with per-event HMAC signing using the `STREAMING-AWS4-HMAC-SHA256-EVENTS` signature scheme. We implemented the complete signing stack from scratch in Python:

- **Nested EventStream frames** — each event is wrapped in an outer signed frame (`:date` + `:chunk-signature` headers) containing an inner event frame (`:event-type: chunk` + Nova Sonic JSON payload)
- **Chained HMAC signing** — every event is signed with a rolling signature derived from the prior event's signature, starting from the initial HTTP request SigV4 signature
- **Real-time audio I/O** — concurrent async send/receive loop streams PCM audio to Nova Sonic and collects base64-encoded speech responses

```python
# Signing chain per event
string_to_sign = (
    "AWS4-HMAC-SHA256-PAYLOAD\n"
    f"{amz_date}\n{credential_scope}\n"
    f"{prior_signature_hex}\n"
    f"{sha256(date_header_bytes)}\n"
    f"{sha256(inner_frame_bytes)}"
)
event_signature = HMAC(signing_key, string_to_sign, sha256)
```

### Nova Lite — Intelligent Triage

Nova Lite powers the multi-step triage engine with structured JSON outputs:

- **Incident classification** — type, severity (HIGH/MEDIUM/LOW), severity score, probable cause
- **Adaptive questioning** — generates the next most relevant triage question based on incident type and conversation history, stops at 4 questions or when enough is known
- **Responder brief generation** — single prompt generates tailored intelligence for all four audiences (fire, EMS, police, bystander) from the completed triage conversation
- **Image analysis** — visual evidence from uploaded photos feeds into the initial incident assessment

### RAG with Titan Embed

15 emergency protocol documents are indexed with Amazon Titan Embed Text v2 (1024-dim). At incident creation, the most relevant protocol is retrieved via cosine similarity and attached to all responder dashboards as a protocol reference.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         SentinelAI                              │
│                                                                 │
│  ┌──────────────┐    ┌──────────────────────────────────────┐   │
│  │   Caller     │    │           AI Pipeline                │   │
│  │  (Browser)   │◄──►│                                      │   │
│  │              │    │  Nova Sonic (voice triage)           │   │
│  │  Voice Input │    │       ↓                              │   │
│  │  Text Chat   │    │  Nova Lite (classification)          │   │
│  └──────────────┘    │       ↓                              │   │
│                      │  Titan Embed (RAG lookup)            │   │
│  ┌──────────────┐    │       ↓                              │   │
│  │  Dispatcher  │    │  Nova Lite (responder briefs)        │   │
│  │  Dashboard   │◄───│       ↓                              │   │
│  │              │    │  Structured JSON → all dashboards    │   │
│  └──────────────┘    └──────────────────────────────────────┘   │
│                                                                 │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐                 │
│  │    Fire    │  │    EMS     │  │   Police   │                 │
│  │  Responder │  │  Responder │  │  Responder │                 │
│  │  Dashboard │  │  Dashboard │  │  Dashboard │                 │
│  └────────────┘  └────────────┘  └────────────┘                 │
└─────────────────────────────────────────────────────────────────┘

Backend: FastAPI + Python 3.12   Frontend: Next.js 14 + Tailwind CSS
AWS: Bedrock (us-east-1)         Vector DB: In-memory FAISS-style cosine index
```

---

## Data Flow

```
1. Incident Created
   └─► Titan Embed retrieves closest emergency protocol (RAG)
   └─► Nova Lite classifies type/severity from initial transcript + images

2. Voice Triage (Nova Sonic)
   └─► HTTP/2 bidirectional stream opened to Bedrock
   └─► Signed event sequence: sessionStart → promptStart → contentStart → audio chunks → contentEnd → promptEnd → sessionEnd
   └─► Nova Sonic responds with speech + text transcript
   └─► 4 targeted questions extracted from conversation

3. Triage Complete
   └─► Nova Lite generates responder briefs (fire/EMS/police/bystander) from Q&A
   └─► Bystander instructions spoken aloud via Web Speech API
   └─► Responder pages poll and display live intelligence

4. Responders En Route
   └─► Each team sees role-filtered intelligence from actual caller statements
   └─► Protocol reference attached from RAG retrieval
   └─► Severity/type/cause displayed with color-coded urgency
```

---

## Key Technical Achievements

- **Nova Sonic from scratch** — Full `STREAMING-AWS4-HMAC-SHA256-EVENTS` implementation without SDK wrappers; correct nested frame structure, chained HMAC, and concurrent async I/O
- **Role-differentiated AI briefs** — Single AI call generates four distinct, caller-fact-derived intelligence packages (no generic advice — each point references what the caller actually said)
- **End-to-end voice pipeline** — Browser microphone → PCM audio → Nova Sonic → base64 speech response → browser playback, all in real-time
- **RAG emergency protocols** — 15 curated emergency protocol documents indexed with Titan Embed, surfaced per-incident
- **Multi-stakeholder UX** — Separate role-aware dashboards for Caller, Dispatcher, Fire, EMS, and Police — each sees only what they need

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, TypeScript, Tailwind CSS, Lucide Icons |
| Backend | FastAPI, Python 3.12, asyncio, aiohttp |
| AI — Voice | Amazon Nova Sonic (`amazon.nova-sonic-v1:0`) via raw HTTP/2 + SigV4 event signing |
| AI — Text | Amazon Nova Lite (`amazon.nova-2-lite-v1:0`) via Bedrock Converse API |
| AI — Embeddings | Amazon Titan Embed Text v2 (`amazon.titan-embed-text-v2:0`) |
| AWS | Amazon Bedrock (us-east-1) |
| Vector Search | In-memory cosine similarity (no external DB required) |
| Auth | AWS credentials via environment / IAM role |

---

## Project Structure

```
SentinelAI/
├── backend/
│   └── app/
│       ├── api/routes/
│       │   ├── incidents.py        # Incident CRUD + Nova Lite classification
│       │   ├── triage.py           # Triage chat, report, responder briefs
│       │   └── voice.py            # Nova Sonic voice session endpoints
│       ├── agents/
│       │   └── triage_agent.py     # Nova Lite triage Q&A + brief generation
│       ├── services/
│       │   ├── nova/
│       │   │   ├── sonic_service.py    # Nova Sonic HTTP/2 + event signing
│       │   │   ├── lite_service.py     # Nova Lite Converse API wrapper
│       │   │   └── prompt_templates.py # Structured prompts
│       │   ├── triage/
│       │   │   └── triage_service.py   # Triage orchestration
│       │   └── rag/
│       │       └── rag_service.py      # Titan Embed + cosine retrieval
│       └── schemas/
│           └── incident.py         # Pydantic models
└── frontend/
    └── src/
        ├── app/
        │   ├── citizen/[sessionId]/    # Caller triage + bystander instructions
        │   ├── responder/[role]/[id]/  # Role-specific responder dashboards
        │   └── dispatcher/            # Dispatcher overview
        ├── components/
        │   └── responder/
        │       └── ArrivalBrief.tsx   # Role-filtered intelligence card
        └── lib/
            └── api.ts                 # API client + types
```

---

## Setup

### Prerequisites
- Python 3.12+
- Node.js 18+
- AWS credentials with Bedrock access (us-east-1)
- Nova Sonic, Nova Lite, and Titan Embed enabled in your AWS account

### Backend

```bash
cd backend
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env`:
```env
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_DEFAULT_REGION=us-east-1
```

```bash
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Navigating the App

SentinelAI has separate role-based views. Here is how to access each one:

**1. Start here — Caller / Citizen Page**

URL: `http://localhost:3000/citizen/<session_id>`

This is where the emergency is reported. Open this first. Once you submit your report, a `session_id` is created — copy it from the URL bar. You will use it to open all other views.

---

**2. Command Center (Dispatcher)**

URL: `http://localhost:3000/command/<session_id>`

Paste the session ID from the citizen page. Shows the full incident overview, live AI situation brief, dispatched units on the map, incident timeline, and PDF export.

---

**3. Fire Brigade Responder**

URL: `http://localhost:3000/responder/<session_id>/fire`

---

**4. EMS / Ambulance Responder**

URL: `http://localhost:3000/responder/<session_id>/ambulance`

---

**5. Police Responder**

URL: `http://localhost:3000/responder/<session_id>/police`

---

> **Tip:** Open all five views in separate browser tabs using the same `session_id`. They all update live and reflect the same incident in real time.

---

## Environment Variables

| Variable | Description |
|---|---|
| `AWS_ACCESS_KEY_ID` | AWS access key with Bedrock permissions |
| `AWS_SECRET_ACCESS_KEY` | AWS secret access key |
| `AWS_DEFAULT_REGION` | AWS region — must be `us-east-1` for Nova Sonic |

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/incidents/` | Create incident (triggers classification + RAG) |
| `GET` | `/incidents/{session_id}` | Get incident state for polling |
| `POST` | `/triage/start/{session_id}` | Start triage, get first question |
| `POST` | `/triage/chat/{session_id}` | Submit answer, get next question |
| `POST` | `/triage/report/{session_id}` | Generate emergency report |
| `POST` | `/triage/responder-briefs/{session_id}` | Generate all responder briefs |
| `POST` | `/voice/session` | Start Nova Sonic voice session |
| `GET` | `/voice/session/{session_id}` | Poll voice session transcript |

---

## Emergency Protocol Knowledge Base

The RAG system indexes 15 emergency response protocols:

| Protocol | Coverage |
|---|---|
| Fire Emergency Response | Structure fires, evacuation, suppression |
| Medical Emergency — Cardiac | CPR, AED, cardiac arrest response |
| Medical Emergency — Trauma | Bleeding control, fractures, shock |
| Hazardous Materials | HAZMAT containment, decontamination |
| Road Traffic Accident | Extrication, multi-casualty triage |
| Mass Casualty Incident | START triage, resource allocation |
| Mental Health Crisis | De-escalation, psychiatric emergencies |
| Drowning / Water Rescue | Aquatic emergencies, resuscitation |
| Building Collapse | Structural rescue, victim extraction |
| Overdose / Poisoning | Toxicology response, antidote protocols |
| Pediatric Emergency | Age-specific resuscitation, child trauma |
| Obstetric Emergency | Emergency delivery, maternal hemorrhage |
| Electrical Injury | High-voltage incidents, arc flash |
| Natural Disaster | Earthquake, flood, evacuation protocols |
| Active Threat / Security | Lockdown, casualty care under threat |

---

## Nova Model Capabilities Used

| Capability | Nova Model | Implementation |
|---|---|---|
| Real-time bidirectional voice | Nova Sonic | `sonic_service.py` — full HTTP/2 + event signing |
| Structured JSON classification | Nova Lite | `triage_agent.assess()` → incident type/severity |
| Adaptive conversational triage | Nova Lite | `triage_agent.generate_followup_question()` |
| Multi-audience brief generation | Nova Lite | `triage_agent.generate_responder_briefs()` |
| Image/visual evidence analysis | Nova Lite | Multimodal incident context |
| Document embedding + retrieval | Titan Embed v2 | `rag_service.py` — 15 protocol documents |

---

## Built For

**Amazon Nova Hackathon** — This project demonstrates the breadth of Amazon Nova's capabilities applied to a high-stakes, real-world domain where AI can meaningfully improve outcomes. Every core AI feature runs through Amazon Bedrock using Nova models.

---

*SentinelAI — Because in an emergency, intelligence is the difference.*
# SentinelAI
