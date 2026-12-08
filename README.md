# Paper2Push: Autonomous Capstone Ideation & Research Reproducibility Engine

Paper2Push helps final-year engineering students turn rough project ideas and reference PDFs into verified, novel, production-ready GitHub repositories using a deterministic 5-stage **LangGraph Finite State Machine (FSM)** over a shared **Blackboard State (`ArtifactState`)** with a **Human-in-the-Loop (HITL)** approval checkpoint and a **Self-Healing Execution Sandbox**.

---

## 1. Architecture & 5-Stage LangGraph Pipeline

```mermaid
graph LR
    DBX[Dropbox SDK / Local Upload] --> A1[Agent 1: Novelty Auditor]
    A1 --> A2[Agent 2: Combinatorial Tech Planner]
    A2 -->|interrupt_before HITL Gate| HITL{User Blueprint Approval}
    HITL -->|Approve & Build Code| A3[Agent 3: Code & Synthetic Data Synthesizer]
    A3 --> A4[Agent 4: Self-Healing Sandbox]
    A4 -->|Up to 5 Patch Iterations| A5[Agent 5: Empirical Validity Auditor & Publisher]
```

### Repository Structure
- `/backend/state.py`: Strictly typed `ArtifactState` (`TypedDict`) Blackboard schema and Pydantic models.
- `/backend/dropbox_ingest.py`: Dropbox folder synchronization (`dropbox` SDK) and PDF extraction (`PyMuPDF` / `fitz`).
- `/backend/agents.py`:
  - **Agent 1 (Ingestion & Existing-Work / Novelty Auditor):** Queries Semantic Scholar API and GitHub Search API to produce a Novelty & Overlap Report.
  - **Agent 2 (Combinatorial Tech-Upgrade Planner):** Performs capability matching against student skills and generates 3 ranked Project Blueprints.
  - **Agent 3 (Code & Synthetic Data Synthesizer):** Uses `google-genai` to generate PEP-8 compliant `model.py`, `dataset.py` (Mahalanobis-separated Gaussian clusters), `train.py` (`--dry-run`), and `requirements.txt`.
  - **Agent 4 (Self-Healing Execution Sandbox):** Executes `python train.py --dry-run` in isolated Docker (`network_mode="none"`) with subprocess fallback, classifying errors into Type I–IV buckets and patching up to 5 attempts.
  - **Agent 5 (Empirical Validity Auditor & GitHub Publisher):** Verifies monotonic loss decrease, calculates the composite Novelty & Reproducibility Index (0–100), generates `README.md` + `.github/workflows/ci.yml`, pushes via `PyGithub`, and packages a `.zip` archive.
- `/backend/graph.py`: LangGraph `StateGraph` compiled with `MemorySaver` checkpointer and `interrupt_before=["agent_3_synthesizer"]`.
- `/backend/main.py`: FastAPI + Uvicorn + WebSockets (`/ws/{run_id}`).
- `/src/`: React + Vite + Tailwind CSS developer dashboard.

---

## 2. Environment Variables

Create a `.env` file in the root directory:

```env
GEMINI_API_KEY="your_gemini_api_key_here"
DROPBOX_ACCESS_TOKEN="optional_dropbox_oauth_access_token"
GITHUB_TOKEN="optional_github_personal_access_token"
```

---

## 3. One-Command Startup Instructions

### Full-Stack Web Dashboard + Embedded Sandbox Server (Port 3000)
```bash
npm install && npm run dev
```

### Standalone Python FastAPI + LangGraph Backend (`/backend`)
```bash
pip install -r backend/requirements.txt && uvicorn main:app --app-dir backend --host 0.0.0.0 --port 8000 --reload
```
