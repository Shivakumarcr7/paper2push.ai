from typing import TypedDict, List, Dict, Optional, Any
from pydantic import BaseModel


class ExistingWorkItem(BaseModel):
    source: str
    title: str
    url: str
    year_or_stars: str
    summary: str
    solved_aspects: str
    technical_gap: str
    authors: Optional[str] = None
    language: Optional[str] = None
    overlap_score: Optional[float] = None


class NoveltyReport(BaseModel):
    problem_statement: str
    domain: str
    mathematical_formulation: str
    baseline_methods: List[str]
    existing_works: List[ExistingWorkItem]
    unsolved_gaps: List[str]
    overlap_percentage: float
    source_status: Optional[Dict[str, str]] = None


class ProjectBlueprint(BaseModel):
    id: str
    rank: int
    title: str
    novelty_delta: str
    tech_stack_combination: List[str]
    model_architecture: str
    dataset_strategy: str
    evaluation_metrics: List[str]
    summary_markdown: str
    input_shape: Optional[str] = None
    output_classes: Optional[str] = None
    architecture_summary: Optional[str] = None
    stack_overlap_ratio: Optional[float] = None


class HealingRecord(BaseModel):
    attempt: int
    error_bucket: str
    traceback_excerpt: str
    patched_file: str
    patch_explanation: str
    exit_code: int


class AuditScorecard(BaseModel):
    novelty_coverage_score: int
    build_stability_score: int
    convergence_score: int
    parameter_integrity_score: int
    composite_index: int
    monotonic_loss_verified: bool
    trainable_parameters: int
    epoch_losses: List[Dict[str, float]]
    healing_attempts_used: int
    build_passed: bool = True
    execution_time_sec: Optional[float] = None


class ArtifactState(TypedDict):
    run_id: str
    dropbox_path: Optional[str]
    dropbox_token: Optional[str]
    github_token: Optional[str]
    raw_documents: List[Dict[str, str]]
    student_skills: List[str]
    stage: str
    novelty_report: Optional[Dict[str, Any]]
    proposed_blueprints: List[Dict[str, Any]]
    approved_blueprint: Optional[Dict[str, Any]]
    generated_files: Dict[str, str]
    healing_history: List[Dict[str, Any]]
    healing_attempt: int
    sandbox_passed: bool
    audit_scorecard: Optional[Dict[str, Any]]
    github_repo_url: Optional[str]
    zip_download_ready: bool
    logs: List[str]
