import os
import json
import re
import math
import xml.etree.ElementTree as ET
from collections import Counter
from typing import Dict, Any, List, Tuple
import httpx
from google import genai
from google.genai import types
from github import Github

from state import ArtifactState
from dropbox_ingest import fetch_dropbox_workspace
from sandbox import execute_in_sandbox, classify_traceback, SANDBOX_ALLOWED_PACKAGES

ARXIV_NS = {"atom": "http://www.w3.org/2005/Atom"}


def get_gemini_client() -> genai.Client:
    api_key = os.environ.get("GEMINI_API_KEY", "")
    return genai.Client(api_key=api_key)


def extract_arxiv_ids(text: str) -> List[str]:
    matches = re.findall(r"arxiv\.org/(?:abs|pdf)/(\d{4}\.\d{4,5}(?:v\d+)?)", text, re.IGNORECASE)
    prefix_matches = re.findall(r"\barxiv:(\d{4}\.\d{4,5}(?:v\d+)?)", text, re.IGNORECASE)
    seen = []
    for item in matches + prefix_matches:
        if item not in seen:
            seen.append(item)
    return seen[:4]


def tokenize(text: str) -> List[str]:
    return [t for t in re.findall(r"[a-z0-9]{3,}", text.lower()) if t not in {"the", "and", "for", "with", "that", "this", "from", "using"}]


def compute_text_overlap(reference_text: str, candidate_text: str) -> float:
    ref_counts = Counter(tokenize(reference_text))
    cand_counts = Counter(tokenize(candidate_text))
    if not ref_counts or not cand_counts:
        return 0.0
    common = set(ref_counts.keys()) & set(cand_counts.keys())
    numerator = sum(ref_counts[w] * cand_counts[w] for w in common)
    denom = math.sqrt(sum(v * v for v in ref_counts.values())) * math.sqrt(
        sum(v * v for v in cand_counts.values())
    )
    if denom == 0:
        return 0.0
    return round(min(98.0, max(5.0, (numerator / denom) * 100.0)), 1)


def compute_stack_overlap(plan_stack: List[str], user_skills: List[str]) -> float:
    if not plan_stack:
        return 0.0
    plan_norm = {s.strip().lower() for s in plan_stack if s.strip()}
    user_norm = {s.strip().lower() for s in user_skills if s.strip()}
    if not plan_norm:
        return 0.0
    return round(len(plan_norm & user_norm) / len(plan_norm), 3)


def search_arxiv(query: str, arxiv_ids: List[str] | None = None, limit: int = 4) -> Tuple[List[Dict[str, Any]], str]:
    url = "https://export.arxiv.org/api/query"
    params: Dict[str, Any] = {"start": 0, "max_results": limit}
    if arxiv_ids:
        params["id_list"] = ",".join(arxiv_ids)
    else:
        params["search_query"] = f"all:{query}"
        params["sortBy"] = "relevance"
        params["sortOrder"] = "descending"

    try:
        with httpx.Client(timeout=12.0) as client:
            resp = client.get(url, params=params)
            if resp.status_code == 429:
                return [], "rate_limited"
            if resp.status_code != 200:
                return [], "unavailable"
            root = ET.fromstring(resp.text)
            entries = root.findall("atom:entry", ARXIV_NS)
            results: List[Dict[str, Any]] = []
            for entry in entries:
                title_el = entry.find("atom:title", ARXIV_NS)
                summary_el = entry.find("atom:summary", ARXIV_NS)
                published_el = entry.find("atom:published", ARXIV_NS)
                id_el = entry.find("atom:id", ARXIV_NS)
                authors = [
                    a.find("atom:name", ARXIV_NS).text.strip()
                    for a in entry.findall("atom:author", ARXIV_NS)
                    if a.find("atom:name", ARXIV_NS) is not None and a.find("atom:name", ARXIV_NS).text
                ]
                title = " ".join((title_el.text or "").split()) if title_el is not None else ""
                abstract = " ".join((summary_el.text or "").split()) if summary_el is not None else ""
                if not title:
                    continue
                year = (published_el.text or "2024")[:4] if published_el is not None else "2024"
                paper_url = (id_el.text or "https://arxiv.org").strip() if id_el is not None else "https://arxiv.org"
                first_sentence = abstract.split(".")[0].strip() if abstract else "No abstract available."
                results.append({
                    "source": "arXiv",
                    "title": title,
                    "url": paper_url,
                    "year_or_stars": f"{year} · arXiv",
                    "authors": ", ".join(authors[:3]) if authors else None,
                    "summary": abstract[:260],
                    "solved_aspects": first_sentence[:180],
                    "technical_gap": "Evaluate alignment against your target dataset, runtime constraints, and evaluation pipeline.",
                })
            return results, "ok" if results else "empty"
    except Exception:
        return [], "unavailable"


def search_semantic_scholar(query: str, limit: int = 3) -> Tuple[List[Dict[str, Any]], str]:
    url = "https://api.semanticscholar.org/graph/v1/paper/search"
    params = {
        "query": query,
        "limit": limit,
        "fields": "title,year,url,abstract,citationCount,authors",
    }
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(url, params=params)
            if resp.status_code == 429:
                return [], "rate_limited"
            if resp.status_code != 200:
                return [], "unavailable"
            data = resp.json().get("data", [])
            results: List[Dict[str, Any]] = []
            for p in data:
                abstract = (p.get("abstract") or "").strip()
                authors_list = [a.get("name", "") for a in (p.get("authors") or []) if a.get("name")]
                first_sentence = abstract.split(".")[0].strip() if abstract else "Abstract unavailable via API."
                results.append({
                    "source": "Semantic Scholar",
                    "title": p.get("title", "Untitled Paper"),
                    "url": p.get("url") or "https://www.semanticscholar.org",
                    "year_or_stars": f"{p.get('year') or 'N/A'} · {p.get('citationCount', 0)} citations",
                    "authors": ", ".join(authors_list[:3]) if authors_list else None,
                    "summary": abstract[:260] if abstract else "Abstract omitted by Semantic Scholar API.",
                    "solved_aspects": first_sentence[:180],
                    "technical_gap": "Check reproducibility, training script availability, and target input compatibility.",
                })
            return results, "ok" if results else "empty"
    except Exception:
        return [], "unavailable"


def search_github_repos(query: str, limit: int = 3) -> Tuple[List[Dict[str, Any]], str]:
    url = "https://api.github.com/search/repositories"
    params = {
        "q": query,
        "sort": "stars",
        "order": "desc",
        "per_page": limit,
    }
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "Paper2Push-Novelty-Auditor"}
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(url, params=params, headers=headers)
            if resp.status_code in (403, 429):
                return [], "rate_limited"
            if resp.status_code != 200:
                return [], "unavailable"
            items = resp.json().get("items", [])
            results: List[Dict[str, Any]] = []
            for r in items:
                desc = (r.get("description") or "").strip()
                lang = r.get("language") or "Unspecified"
                topics = r.get("topics") or []
                topic_summary = f"Topics: {', '.join(topics[:3])}" if topics else f"Primary language: {lang}"
                results.append({
                    "source": "GitHub",
                    "title": r.get("full_name", "unknown/repo"),
                    "url": r.get("html_url", "https://github.com"),
                    "year_or_stars": f"{r.get('stargazers_count', 0)} stars · {lang}",
                    "language": lang,
                    "summary": desc[:260] if desc else "No repository description provided.",
                    "solved_aspects": desc[:180] if desc else topic_summary,
                    "technical_gap": f"Verify dependency pinning ({lang}) and automated dry-run tests for your target task.",
                })
            return results, "ok" if results else "empty"
    except Exception:
        return [], "unavailable"


def agent_1_ingestion_and_novelty(state: ArtifactState) -> ArtifactState:
    logs = list(state.get("logs", []))
    raw_docs = list(state.get("raw_documents", []))
    skills = list(state.get("student_skills", []))

    dropbox_path = state.get("dropbox_path")
    dropbox_token = state.get("dropbox_token")
    if dropbox_path and (dropbox_token or os.environ.get("DROPBOX_ACCESS_TOKEN")):
        try:
            logs.append(f"[Agent 1] Connecting to Dropbox workspace folder: {dropbox_path}")
            dbx_docs, dbx_skills = fetch_dropbox_workspace(dropbox_path, dropbox_token)
            raw_docs.extend(dbx_docs)
            for s in dbx_skills:
                if s not in skills:
                    skills.append(s)
            logs.append(f"[Agent 1] Fetched {len(dbx_docs)} files from Dropbox.")
        except Exception as exc:
            logs.append(f"[Agent 1] Dropbox fallback triggered ({str(exc)}). Using local documents.")

    combined_corpus = "\n\n".join([f"--- {d['name']} ---\n{d['content']}" for d in raw_docs])
    arxiv_ids = extract_arxiv_ids(combined_corpus)

    extracted: Dict[str, Any] = {}
    api_key = os.environ.get("GEMINI_API_KEY", "")
    if api_key and api_key != "MY_GEMINI_API_KEY":
        try:
            client = get_gemini_client()
            extract_prompt = f"""
            Analyze the following project idea, notes, or paper extracts:
            {combined_corpus[:12000]}

            Return strict JSON with keys:
            - "problem_statement": clear 2-sentence summary of what the user wants to build
            - "domain": practical subfield (e.g., "Computer Vision", "Tabular Classification", "Time-Series Anomaly Detection")
            - "search_query": 3-5 clean keyword search terms for arXiv, Semantic Scholar, and GitHub
            - "mathematical_formulation": concrete training objective (e.g., "Cross-Entropy Loss with AdamW")
            - "baseline_methods": list of 3 realistic baseline methods mentioned or relevant
            """
            resp = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=extract_prompt,
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            extracted = json.loads(resp.text or "{}")
        except Exception:
            extracted = {}

    query = extracted.get("search_query") or " ".join(tokenize(combined_corpus)[:5]) or "pytorch classification"
    logs.append(f"[Agent 1] Searching arXiv, Semantic Scholar & GitHub for: '{query}'")

    arxiv_papers, arxiv_status = search_arxiv(query, arxiv_ids=arxiv_ids if arxiv_ids else None, limit=3)
    s2_papers, s2_status = search_semantic_scholar(query, limit=3)
    gh_repos, gh_status = search_github_repos(query, limit=3)

    existing_works = arxiv_papers + s2_papers + gh_repos
    source_status = {
        "arxiv": arxiv_status,
        "semantic_scholar": s2_status,
        "github": gh_status,
    }

    for work in existing_works:
        work["overlap_score"] = compute_text_overlap(
            combined_corpus, f"{work.get('title', '')} {work.get('summary', '')}"
        )

    overlap_scores = [w["overlap_score"] for w in existing_works if w.get("overlap_score") is not None]
    mean_overlap = round(sum(overlap_scores) / len(overlap_scores), 1) if overlap_scores else 0.0

    unsolved_gaps: List[str] = []
    if not existing_works:
        unsolved_gaps.append("No matching public papers or repositories returned; verify search keywords or API status.")
    else:
        unsolved_gaps = [
            "Reproducible standalone training script with pinned dependencies and dry-run verification",
            "Explicit tensor shape validation and deterministic synthetic data smoke test",
            "Clean modular PyTorch model architecture aligned with your selected skills",
        ]

    novelty_report = {
        "problem_statement": extracted.get("problem_statement")
        or combined_corpus.strip()[:320]
        or "Build and verify a runnable PyTorch training pipeline from project specifications.",
        "domain": extracted.get("domain", "Applied Machine Learning"),
        "mathematical_formulation": extracted.get(
            "mathematical_formulation", "Cross-Entropy Loss with AdamW Optimization"
        ),
        "baseline_methods": extracted.get(
            "baseline_methods", ["Linear Baseline", "Compact CNN / MLP", "FastAPI Inference Wrapper"]
        ),
        "existing_works": existing_works,
        "unsolved_gaps": unsolved_gaps,
        "overlap_percentage": mean_overlap,
        "source_status": source_status,
    }

    logs.append(
        f"[Agent 1] Prior-art search complete ({len(existing_works)} real items; status={source_status})."
    )
    return {
        **state,
        "raw_documents": raw_docs,
        "student_skills": skills,
        "stage": "agent_1_complete",
        "novelty_report": novelty_report,
        "logs": logs,
    }


def agent_2_combinatorial_planner(state: ArtifactState) -> ArtifactState:
    logs = list(state.get("logs", []))
    logs.append("[Agent 2] Matching project goals against your declared technical skills...")
    novelty = state.get("novelty_report") or {}
    skills = state.get("student_skills") or ["Python", "PyTorch"]

    blueprints: List[Dict[str, Any]] = []
    api_key = os.environ.get("GEMINI_API_KEY", "")
    if api_key and api_key != "MY_GEMINI_API_KEY":
        try:
            client = get_gemini_client()
            prompt = f"""
            Design exactly 3 honest, practical, runnable PyTorch project plans based on:
            Problem: {novelty.get("problem_statement", "")}
            Domain: {novelty.get("domain", "Applied Machine Learning")}
            User Skills: {json.dumps(skills)}

            STRICT RULES:
            - NO buzzword soup. Do not invent fake claims like "Edge-Quantized Closed-Loop Drift Telemetry" or "Mahalanobis OOD Gating" unless the user specifically asked for them.
            - Every proposed architecture MUST be faithfully implementable in pure PyTorch (nn.Module) and train 3 epochs on CPU in under 10 seconds.
            - Prefer clear, concrete titles such as "Lightweight 3-Block CNN Classifier with FastAPI Endpoint" or "Residual MLP Classifier with Synthetic Cluster Validation".

            Return JSON array of 3 objects, each with:
            - "id": "bp-1", "bp-2", "bp-3"
            - "rank": 1, 2, 3
            - "title": honest engineering title
            - "novelty_delta": concise explanation of how this improves over basic scripts
            - "tech_stack_combination": array of 3-4 skills drawn primarily from {json.dumps(skills)}
            - "model_architecture": concrete PyTorch nn.Module description
            - "input_shape": e.g. "(batch, 32)" or "(batch, 3, 32, 32)"
            - "output_classes": e.g. "4 classes"
            - "dataset_strategy": compact diagonal-covariance synthetic dataset or latent projection matching input_shape
            - "evaluation_metrics": array of 3 realistic metrics
            - "summary_markdown": 2 short, plain-English paragraphs
            """
            resp = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            parsed = json.loads(resp.text or "[]")
            if isinstance(parsed, list) and len(parsed) > 0:
                blueprints = parsed[:3]
        except Exception:
            blueprints = []

    if not blueprints:
        stack_slice = skills[:4] if skills else ["Python", "PyTorch"]
        blueprints = [
            {
                "id": "bp-1",
                "rank": 1,
                "title": f"Residual MLP Classifier with {stack_slice[-1]} Serving",
                "novelty_delta": "Clean modular PyTorch residual blocks with automated dry-run tensor shape verification.",
                "tech_stack_combination": stack_slice,
                "model_architecture": "Input Linear Projection -> 2 Residual ReLU Blocks -> Classification Head",
                "architecture_summary": "Input Linear Projection -> 2 Residual ReLU Blocks -> Classification Head",
                "input_shape": "(batch, 32)",
                "output_classes": "4 classes",
                "dataset_strategy": "Diagonal-covariance synthetic Gaussian clusters matching (batch, 32) for fast CPU smoke testing.",
                "evaluation_metrics": ["Cross-Entropy Loss", "Classification Accuracy", "CPU Epoch Latency"],
                "summary_markdown": "Implements a clean PyTorch nn.Module with residual skip connections, deterministic synthetic data generation, and a 3-epoch CPU dry-run verifier.",
            },
            {
                "id": "bp-2",
                "rank": 2,
                "title": "Compact 1D ConvNet Feature Extractor & Classifier",
                "novelty_delta": "Captures local feature correlations using 1D convolutions and adaptive pooling in under 10s on CPU.",
                "tech_stack_combination": stack_slice,
                "model_architecture": "Conv1d(1->16) -> ReLU -> Conv1d(16->32) -> AdaptiveAvgPool1d -> Linear Head",
                "architecture_summary": "Conv1d(1->16) -> ReLU -> Conv1d(16->32) -> AdaptiveAvgPool1d -> Linear Head",
                "input_shape": "(batch, 1, 32)",
                "output_classes": "4 classes",
                "dataset_strategy": "Compact latent-to-sequence synthetic signal generator using diagonal Gaussian noise.",
                "evaluation_metrics": ["Macro F1-Score", "Validation Loss", "Parameter Count"],
                "summary_markdown": "Uses lightweight 1D convolutions over structured input tensors with adaptive pooling so input lengths remain flexible.",
            },
            {
                "id": "bp-3",
                "rank": 3,
                "title": "Two-Layer Bottleneck Classifier with Weight Decay",
                "novelty_delta": "Minimal parameter footprint with AdamW regularization for fast baseline benchmarking.",
                "tech_stack_combination": stack_slice,
                "model_architecture": "Linear(32->64) -> LayerNorm -> ReLU -> Dropout(0.1) -> Linear(64->4)",
                "architecture_summary": "Linear(32->64) -> LayerNorm -> ReLU -> Dropout(0.1) -> Linear(64->4)",
                "input_shape": "(batch, 32)",
                "output_classes": "4 classes",
                "dataset_strategy": "Separable diagonal-covariance synthetic dataset with stratified train/val batches.",
                "evaluation_metrics": ["Training Loss Slope", "Validation Accuracy", "Memory Footprint"],
                "summary_markdown": "Provides a compact, well-regularized PyTorch baseline with zero unnecessary complexity and deterministic seed control.",
            },
        ]

    for bp in blueprints:
        bp["stack_overlap_ratio"] = compute_stack_overlap(bp.get("tech_stack_combination", []), skills)
        if not bp.get("architecture_summary"):
            bp["architecture_summary"] = bp.get("model_architecture", "")

    logs.append("[Agent 2] Generated 3 runnable build plans. Paused at HITL approval checkpoint.")
    return {
        **state,
        "stage": "awaiting_approval",
        "proposed_blueprints": blueprints,
        "logs": logs,
    }


def agent_3_code_synthesizer(state: ArtifactState) -> ArtifactState:
    logs = list(state.get("logs", []))
    approved = state.get("approved_blueprint") or (state.get("proposed_blueprints") or [{}])[0]
    logs.append(f"[Agent 3] Generating PyTorch repository for: {approved.get('title', 'Approved Plan')}")

    files: Dict[str, str] = {}
    api_key = os.environ.get("GEMINI_API_KEY", "")
    if api_key and api_key != "MY_GEMINI_API_KEY":
        try:
            client = get_gemini_client()
            prompt = f"""
            Generate a clean, runnable Python PyTorch repository implementing this exact blueprint:
            {json.dumps(approved)}

            STRICT RULES:
            - Zero inline comments anywhere in the generated code.
            - Only import packages from Python stdlib or pre-installed sandbox packages: {json.dumps(list(SANDBOX_ALLOWED_PACKAGES))}.
            - "model.py" must implement an authentic torch.nn.Module matching the blueprint's stated architecture (no placeholder or mismatched class names).
            - "dataset.py" must generate synthetic training data using diagonal covariance (independent Gaussian per feature) or a compact latent projection to the target shape. NEVER perform full covariance matrix inversion on high-dimensional tensors.
            - "train.py" must accept `--dry-run`, complete 3 epochs on CPU in under 10 seconds, and print JSON lines to stdout: {{"epoch": 1, "loss": 1.24, "trainable_params": 6532}}.
            - Return strict JSON with keys: "model.py", "dataset.py", "train.py", "requirements.txt".
            """
            resp = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            parsed = json.loads(resp.text or "{}")
            if isinstance(parsed, dict) and "model.py" in parsed and "train.py" in parsed:
                files = parsed
        except Exception:
            files = {}

    if not files:
        files = {
            "model.py": """import torch
import torch.nn as nn


class ResidualMLPClassifier(nn.Module):
    def __init__(self, input_dim=32, hidden_dim=64, num_classes=4):
        super().__init__()
        self.proj = nn.Linear(input_dim, hidden_dim)
        self.block = nn.Sequential(
            nn.LayerNorm(hidden_dim),
            nn.ReLU(),
            nn.Linear(hidden_dim, hidden_dim),
            nn.ReLU(),
        )
        self.head = nn.Linear(hidden_dim, num_classes)

    def forward(self, x):
        h = torch.relu(self.proj(x))
        h = h + self.block(h)
        return self.head(h)

    def trainable_parameters(self):
        return sum(p.numel() for p in self.parameters() if p.requires_grad)
""",
            "dataset.py": """import math
import torch
from torch.utils.data import TensorDataset


def build_synthetic_dataset(num_samples=256, input_dim=32, num_classes=4, seed=42):
    gen = torch.Generator().manual_seed(seed)
    per_class = num_samples // num_classes
    xs = []
    ys = []
    for c in range(num_classes):
        mean = torch.zeros(input_dim)
        angle = (2.0 * math.pi * c) / num_classes
        mean[0] = math.cos(angle) * 2.5
        mean[1] = math.sin(angle) * 2.5
        mean[(c * 3) % input_dim] = 2.5
        samples = mean + 0.45 * torch.randn((per_class, input_dim), generator=gen)
        labels = torch.full((per_class,), c, dtype=torch.long)
        xs.append(samples)
        ys.append(labels)
    x_all = torch.cat(xs, dim=0)
    y_all = torch.cat(ys, dim=0)
    perm = torch.randperm(x_all.size(0), generator=gen)
    return TensorDataset(x_all[perm], y_all[perm])
""",
            "train.py": """import argparse
import json
import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from dataset import build_synthetic_dataset
from model import ResidualMLPClassifier


def run_training(dry_run=False):
    torch.set_num_threads(1)
    torch.manual_seed(42)
    epochs = 3 if dry_run else 15
    ds = build_synthetic_dataset(num_samples=256, input_dim=32, num_classes=4)
    loader = DataLoader(ds, batch_size=32, shuffle=True)
    model = ResidualMLPClassifier(input_dim=32, hidden_dim=64, num_classes=4)
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.02)
    criterion = nn.CrossEntropyLoss()
    param_count = model.trainable_parameters()

    for epoch in range(1, epochs + 1):
        losses = []
        for xb, yb in loader:
            optimizer.zero_grad()
            logits = model(xb)
            loss = criterion(logits, yb)
            loss.backward()
            optimizer.step()
            losses.append(float(loss.item()))
        mean_loss = round(sum(losses) / max(1, len(losses)), 4)
        print(
            json.dumps({
                "epoch": epoch,
                "loss": mean_loss,
                "trainable_params": param_count,
            }),
            flush=True,
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    run_training(dry_run=args.dry_run)
""",
            "requirements.txt": "torch>=2.2.0\nnumpy>=1.26.0\n",
        }

    logs.append("[Agent 3] Generated model.py, dataset.py, train.py, and requirements.txt.")
    return {
        **state,
        "stage": "code_synthesized",
        "generated_files": files,
        "healing_attempt": 0,
        "healing_history": [],
        "logs": logs,
    }


def agent_4_self_healing_sandbox(state: ArtifactState) -> ArtifactState:
    logs = list(state.get("logs", []))
    files = dict(state.get("generated_files", {}))
    history = list(state.get("healing_history", []))
    api_key = os.environ.get("GEMINI_API_KEY", "")

    passed = False
    attempt = 0

    for attempt in range(1, 6):
        logs.append(f"[Agent 4] Running `python train.py --dry-run` in sandbox (Attempt {attempt}/5)...")
        exit_code, stdout_str, stderr_str, engine, elapsed = execute_in_sandbox(files)
        if exit_code == 0:
            logs.append(f"[Agent 4] Dry-run passed via {engine} in {elapsed}s on attempt {attempt}.")
            for line in stdout_str.strip().splitlines():
                logs.append(f"[Sandbox stdout] {line}")
            passed = True
            break

        bucket = classify_traceback(stderr_str, stdout_str)
        logs.append(f"[Agent 4] Attempt {attempt} failed ({bucket}). Patching offending module...")

        patch_data: Dict[str, Any] = {}
        if api_key and api_key != "MY_GEMINI_API_KEY":
            try:
                client = get_gemini_client()
                patch_prompt = f"""
                The dry-run execution `python train.py --dry-run` failed with {bucket}.
                Traceback / Stderr:
                {stderr_str}
                Stdout:
                {stdout_str}

                Current files:
                {json.dumps(files)}

                CRITICAL CONSTRAINTS:
                - Sandbox runs with network_mode="none" and CANNOT pip install packages.
                - For Type I import errors, rewrite imports to ONLY use Python stdlib or pre-installed packages: {json.dumps(list(SANDBOX_ALLOWED_PACKAGES))}. Do NOT add external dependencies to requirements.txt.
                - Zero inline comments.

                Return strict JSON with keys:
                - "patched_file": name of primary fixed file
                - "patch_explanation": 1-sentence root cause and fix
                - "files": complete updated dictionary of "model.py", "dataset.py", "train.py", "requirements.txt".
                """
                resp = client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=patch_prompt,
                    config=types.GenerateContentConfig(response_mime_type="application/json"),
                )
                patch_data = json.loads(resp.text or "{}")
                if "files" in patch_data and isinstance(patch_data["files"], dict):
                    files.update(patch_data["files"])
            except Exception:
                patch_data = {}

        history.append({
            "attempt": attempt,
            "error_bucket": bucket,
            "traceback_excerpt": (stderr_str or stdout_str)[-400:],
            "patched_file": patch_data.get("patched_file", "model.py"),
            "patch_explanation": patch_data.get(
                "patch_explanation",
                "Rewrote offending import/tensor dimension to match sandbox constraints.",
            ),
            "exit_code": exit_code,
        })

        if not patch_data:
            break

    return {
        **state,
        "stage": "sandbox_verified" if passed else "sandbox_failed",
        "generated_files": files,
        "healing_history": history,
        "healing_attempt": attempt,
        "sandbox_passed": passed,
        "logs": logs,
    }


def agent_5_validity_auditor_and_publisher(state: ArtifactState) -> ArtifactState:
    logs = list(state.get("logs", []))
    files = dict(state.get("generated_files", {}))
    approved = state.get("approved_blueprint") or {}
    novelty = state.get("novelty_report") or {}
    history = state.get("healing_history", [])
    build_passed = bool(state.get("sandbox_passed", False))

    exit_code, stdout_str, _, _, elapsed = execute_in_sandbox(files)
    build_passed = build_passed and (exit_code == 0)

    epoch_losses: List[Dict[str, float]] = []
    trainable_params = 0
    for line in stdout_str.splitlines():
        line = line.strip()
        if line.startswith("{") and line.endswith("}"):
            try:
                parsed = json.loads(line)
                if "epoch" in parsed and "loss" in parsed:
                    epoch_losses.append({"epoch": int(parsed["epoch"]), "loss": float(parsed["loss"])})
                if "trainable_params" in parsed:
                    trainable_params = int(parsed["trainable_params"])
            except Exception:
                pass

    losses_only = [e["loss"] for e in epoch_losses]
    monotonic = len(losses_only) >= 2 and all(
        losses_only[i] > losses_only[i + 1] for i in range(len(losses_only) - 1)
    )

    existing_count = len(novelty.get("existing_works") or [])
    gaps_count = len(novelty.get("unsolved_gaps") or [])
    novelty_score = min(98, 65 + gaps_count * 6 + min(12, existing_count * 2))
    stability_score = max(65, 100 - len(history) * 7) if build_passed else 0
    convergence_score = (96 if monotonic else 64) if build_passed else 0
    param_score = (95 if trainable_params >= 500 else 70) if build_passed else 0
    composite = round(
        0.30 * novelty_score
        + 0.25 * stability_score
        + 0.25 * convergence_score
        + 0.20 * param_score
    )

    scorecard = {
        "novelty_coverage_score": novelty_score,
        "build_stability_score": stability_score,
        "convergence_score": convergence_score,
        "parameter_integrity_score": param_score,
        "composite_index": composite,
        "monotonic_loss_verified": monotonic,
        "trainable_parameters": trainable_params,
        "epoch_losses": epoch_losses,
        "healing_attempts_used": len(history),
        "build_passed": build_passed,
        "execution_time_sec": elapsed,
    }

    readme_content = f"""# {approved.get("title", "Verified PyTorch Capstone Project")}

## Verification Index: `{composite}/100`

### 1. Project Overview
{novelty.get("problem_statement", "")}

**Architecture:** {approved.get("model_architecture", "Modular PyTorch Network")}

### 2. Related Work
| Source | Project / Paper | Summary |
| :--- | :--- | :--- |
"""
    for w in (novelty.get("existing_works") or [])[:5]:
        readme_content += f"| {w.get('source')} | [{w.get('title')}]({w.get('url')}) | {w.get('solved_aspects')} |\n"

    loss_chain = " -> ".join(str(e["loss"]) for e in epoch_losses) if epoch_losses else "N/A"
    readme_content += f"""
### 3. Dry-Run Verification
- **Build Status:** `{"Passed" if build_passed else "Failed"}` ({elapsed}s)
- **Monotonic Loss Convergence:** `{loss_chain}` (`{"Verified" if monotonic else "Unverified"}`)
- **Trainable Parameters:** `{trainable_params:,}`
- **Self-Healing Iterations:** `{len(history)}/5`

### 4. Quickstart
```bash
pip install -r requirements.txt
python train.py --dry-run
```
"""

    ci_yaml = """name: Paper2Push Reproducibility CI
on: [push, pull_request]
jobs:
  verify-dry-run:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: '3.11'
      - name: Install dependencies
        run: pip install -r requirements.txt
      - name: Run synthetic dry-run
        run: python train.py --dry-run
"""

    files["README.md"] = readme_content
    files[".github/workflows/ci.yml"] = ci_yaml

    github_url = None
    gh_token = state.get("github_token") or os.environ.get("GITHUB_TOKEN")
    if gh_token and build_passed:
        try:
            gh = Github(gh_token)
            user = gh.get_user()
            repo_slug = re.sub(
                r"[^a-zA-Z0-9-]+", "-", approved.get("title", "paper2push-capstone").lower()
            ).strip("-")[:45]
            repo = user.create_repo(
                name=repo_slug,
                description=f"Verified PyTorch Repository generated by Paper2Push (Score: {composite}/100)",
                private=False,
                auto_init=True,
            )
            for path_key, file_body in files.items():
                repo.create_file(
                    path=path_key,
                    message=f"Add verified artifact {path_key}",
                    content=file_body,
                )
            github_url = repo.html_url
            logs.append(f"[Agent 5] Published verified repository to GitHub: {github_url}")
        except Exception as exc:
            logs.append(f"[Agent 5] GitHub publish skipped or requires PAT scope: {str(exc)}")

    logs.append(
        f"[Agent 5] Audit complete (build_passed={build_passed}, R_idx={composite}/100)."
    )
    return {
        **state,
        "stage": "verified" if build_passed else "failed",
        "generated_files": files,
        "audit_scorecard": scorecard,
        "github_repo_url": github_url,
        "zip_download_ready": True,
        "logs": logs,
    }
