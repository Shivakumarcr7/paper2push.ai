import io
import os
import re
import zipfile
from typing import List, Dict, Any, Optional
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from github import Github

from state import ArtifactState
from graph import build_paper2push_graph
from dropbox_ingest import parse_pdf_bytes

app = FastAPI(title="Paper2Push Autonomous Capstone Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

pipeline_graph = build_paper2push_graph()
active_connections: Dict[str, List[WebSocket]] = {}
run_store: Dict[str, ArtifactState] = {}


async def broadcast_event(run_id: str, payload: Dict[str, Any]):
    sockets = active_connections.get(run_id, [])
    for ws in list(sockets):
        try:
            await ws.send_json(payload)
        except Exception:
            pass


class StartPipelineRequest(BaseModel):
    run_id: str
    dropbox_path: Optional[str] = None
    dropbox_token: Optional[str] = None
    github_token: Optional[str] = None
    student_skills: List[str]
    documents: List[Dict[str, str]]


class ApproveBlueprintRequest(BaseModel):
    run_id: str
    approved_blueprint: Dict[str, Any]
    github_token: Optional[str] = None
    simulate_self_healing: Optional[bool] = False


class PushGitHubRequest(BaseModel):
    github_token: Optional[str] = None
    repo_name: Optional[str] = None


@app.websocket("/ws/{run_id}")
async def websocket_endpoint(websocket: WebSocket, run_id: str):
    await websocket.accept()
    active_connections.setdefault(run_id, []).append(websocket)
    if run_id in run_store:
        await websocket.send_json({"type": "state_snapshot", "state": run_store[run_id]})
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        if run_id in active_connections and websocket in active_connections[run_id]:
            active_connections[run_id].remove(websocket)


@app.post("/api/upload-parse")
async def upload_and_parse_files(files: List[UploadFile] = File(...)):
    parsed_docs = []
    for upload in files:
        raw = await upload.read()
        fname = upload.filename or "document.txt"
        if fname.lower().endswith(".pdf"):
            text = parse_pdf_bytes(raw)
        else:
            text = raw.decode("utf-8", errors="replace")
        parsed_docs.append({"name": fname, "content": text})
    return {"documents": parsed_docs}


@app.post("/api/pipeline/start")
async def start_pipeline(req: StartPipelineRequest):
    initial_state: ArtifactState = {
        "run_id": req.run_id,
        "dropbox_path": req.dropbox_path,
        "dropbox_token": req.dropbox_token,
        "github_token": req.github_token,
        "raw_documents": req.documents,
        "student_skills": req.student_skills,
        "stage": "running_agent_1",
        "novelty_report": None,
        "proposed_blueprints": [],
        "approved_blueprint": None,
        "generated_files": {},
        "healing_history": [],
        "healing_attempt": 0,
        "sandbox_passed": False,
        "audit_scorecard": None,
        "github_repo_url": None,
        "zip_download_ready": False,
        "logs": ["[FSM] Initialized ArtifactState Blackboard and starting Agent 1."],
    }
    config = {"configurable": {"thread_id": req.run_id}}
    current_state = initial_state
    for event in pipeline_graph.stream(initial_state, config=config, stream_mode="values"):
        current_state = event
        run_store[req.run_id] = current_state
        await broadcast_event(req.run_id, {"type": "state_update", "state": current_state})

    return {"status": "paused_for_approval", "state": current_state}


@app.post("/api/pipeline/approve")
async def approve_and_resume(req: ApproveBlueprintRequest):
    config = {"configurable": {"thread_id": req.run_id}}
    pipeline_graph.update_state(
        config,
        {
            "approved_blueprint": req.approved_blueprint,
            "github_token": req.github_token,
            "stage": "running_agent_3",
        },
    )
    current_state = run_store.get(req.run_id, {})
    for event in pipeline_graph.stream(None, config=config, stream_mode="values"):
        current_state = event
        run_store[req.run_id] = current_state
        await broadcast_event(req.run_id, {"type": "state_update", "state": current_state})

    return {"status": "completed", "state": current_state}


@app.post("/api/pipeline/{run_id}/push-github")
async def push_to_github(run_id: str, req: PushGitHubRequest):
    state = run_store.get(run_id)
    if not state or not state.get("generated_files"):
        raise HTTPException(status_code=404, detail="Run state not found")

    token = req.github_token or state.get("github_token") or os.environ.get("GITHUB_TOKEN")
    if not token:
        raise HTTPException(
            status_code=400,
            detail="Provide a GitHub Personal Access Token (PAT) in Connections to push directly.",
        )

    approved = state.get("approved_blueprint") or {}
    clean_name = re.sub(
        r"[^a-z0-9-]+",
        "-",
        (req.repo_name or approved.get("title") or "paper2push-capstone").lower(),
    ).strip("-")[:48]

    gh = Github(token)
    user = gh.get_user()
    repo = user.create_repo(
        name=clean_name,
        description="Verified PyTorch repository generated by Paper2Push",
        private=False,
        auto_init=True,
    )
    for file_path, content in state["generated_files"].items():
        repo.create_file(
            path=file_path,
            message=f"Add verified artifact {file_path}",
            content=content,
        )
    state["github_repo_url"] = repo.html_url
    run_store[run_id] = state
    await broadcast_event(run_id, {"type": "state_update", "state": state})
    return {"github_repo_url": repo.html_url, "state": state}


@app.get("/api/pipeline/{run_id}/download-zip")
async def download_repository_zip(run_id: str):
    state = run_store.get(run_id)
    if not state or not state.get("generated_files"):
        raise HTTPException(status_code=404, detail="Generated repository files not found for this run")

    mem_zip = io.BytesIO()
    with zipfile.ZipFile(mem_zip, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file_path, content in state["generated_files"].items():
            zf.writestr(file_path, content)
    mem_zip.seek(0)

    return StreamingResponse(
        mem_zip,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="paper2push-{run_id}.zip"'},
    )
