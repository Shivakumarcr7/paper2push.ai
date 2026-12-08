import React, { useState, useEffect, useRef } from 'react';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';
import { PipelineStepper } from './components/PipelineStepper';
import { HitlReviewPanel } from './components/HitlReviewPanel';
import { CodeAuditWorkspace } from './components/CodeAuditWorkspace';
import {
  ArtifactState,
  ProjectBlueprint,
  UploadedDoc,
} from './utils/pipelineLogic';

const INITIAL_SAMPLE_DOCS: UploadedDoc[] = [
  {
    name: 'capstone_proposal_object_tracking.pdf',
    content: `Title: Real-Time Vision-Based Anomaly Detection on Edge Industrial Conveyors
Abstract: Most final-year student projects rely on static OpenCV Haar Cascade detectors or pretrained YOLOv5 models evaluated strictly on clean offline video splits. When deployed under non-stationary lighting or camera vibration, covariance shift causes severe false-positive spikes.
Baseline Formulation: Cross-entropy classification loss L_ce without out-of-distribution feature gating.
Hardware Target: Edge inference node streaming telemetry to a central inspection dashboard.`,
  },
  {
    name: 'rough_idea_notes.md',
    content: `We want to upgrade standard OpenCV object detection using YOLOv11 + PyTorch custom feature gating and stream live Mahalanobis drift alerts through a FastAPI microservice.`,
  },
];

const INITIAL_SKILLS = ['Python', 'PyTorch', 'OpenCV', 'YOLO', 'FastAPI'];

export default function App() {
  const [runId] = useState<string>(() => `run-${Math.random().toString(36).slice(2, 8)}`);
  const [dropboxPath, setDropboxPath] = useState<string>('/Capstone_2026_Papers');
  const [dropboxToken, setDropboxToken] = useState<string>('');
  const [githubToken, setGithubToken] = useState<string>('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>(INITIAL_SKILLS);
  const [documents, setDocuments] = useState<UploadedDoc[]>(INITIAL_SAMPLE_DOCS);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [isApproving, setIsApproving] = useState<boolean>(false);
  const [isPushingGitHub, setIsPushingGitHub] = useState<boolean>(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'overview' | 'blueprint' | 'code'>('overview');

  const [artifactState, setArtifactState] = useState<ArtifactState>({
    run_id: runId,
    raw_documents: INITIAL_SAMPLE_DOCS,
    student_skills: INITIAL_SKILLS,
    stage: 'idle',
    novelty_report: null,
    proposed_blueprints: [],
    approved_blueprint: null,
    generated_files: {},
    healing_history: [],
    healing_attempt: 0,
    sandbox_passed: false,
    audit_scorecard: null,
    github_repo_url: null,
    zip_download_ready: false,
    logs: [],
  });

  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/${runId}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.state) {
          setArtifactState(msg.state);
        }
      } catch {
        // Ignore malformed frames
      }
    };

    return () => {
      ws.close();
    };
  }, [runId]);

  const handleToggleSkill = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleAddCustomSkill = (skill: string) => {
    if (!selectedSkills.includes(skill)) {
      setSelectedSkills((prev) => [...prev, skill]);
    }
  };

  const handleAddDocuments = (newDocs: UploadedDoc[]) => {
    setDocuments((prev) => [...prev, ...newDocs]);
    setValidationError(null);
  };

  const handleRemoveDocument = (index: number) => {
    setDocuments((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleStartPipeline = async () => {
    if (documents.length === 0 && !dropboxPath.trim()) {
      setValidationError('Please upload at least one reference PDF/note or specify a Dropbox folder path.');
      return;
    }
    if (selectedSkills.length === 0) {
      setValidationError('Please select at least one technical skill tag for combinatorial capability matching.');
      return;
    }

    setValidationError(null);
    setIsBusy(true);
    setPushMessage(null);

    try {
      const response = await fetch('/api/pipeline/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          run_id: runId,
          dropbox_path: dropboxPath,
          dropbox_token: dropboxToken || undefined,
          github_token: githubToken || undefined,
          student_skills: selectedSkills,
          documents,
        }),
      });
      const data = await response.json();
      if (data.state) {
        setArtifactState(data.state);
        setActiveSection('blueprint');
      }
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Failed to start LangGraph novelty pipeline.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleApproveAndGenerate = async (
    approvedBlueprint: ProjectBlueprint,
    simulateSelfHealing: boolean
  ) => {
    setIsApproving(true);
    setPushMessage(null);
    try {
      const response = await fetch('/api/pipeline/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          run_id: runId,
          approved_blueprint: approvedBlueprint,
          github_token: githubToken || undefined,
          simulate_self_healing: simulateSelfHealing,
        }),
      });
      const data = await response.json();
      if (data.state) {
        setArtifactState(data.state);
        setActiveSection('code');
      }
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Failed to resume LangGraph code synthesis.'
      );
    } finally {
      setIsApproving(false);
    }
  };

  const handlePushToGitHub = async () => {
    setIsPushingGitHub(true);
    setPushMessage(null);
    try {
      const response = await fetch(`/api/pipeline/${runId}/push-github`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          github_token: githubToken || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setPushMessage(data.error || 'Provide a valid GitHub PAT in the left panel to push directly.');
      } else if (data.github_repo_url) {
        setArtifactState(data.state);
        setPushMessage(`Successfully pushed verified repository to ${data.github_repo_url}`);
      }
    } catch (err) {
      setPushMessage(err instanceof Error ? err.message : 'GitHub push error.');
    } finally {
      setIsPushingGitHub(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between gap-8 border-b border-slate-800 bg-slate-950 px-6 py-4">
        <a
          href="#top"
          className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          Paper2Push
        </a>

        <nav
          aria-label="Workspace Sections"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"
        >
          <a
            href="#novelty-gate"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('overview');
            }}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            Novelty Auditor
          </a>
          <a
            href="#hitl-blueprints"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('blueprint');
            }}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            Blueprint Gate
          </a>
          <a
            href="#sandbox-code"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('code');
            }}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            Code & Sandbox
          </a>
          <a
            href="#reproducibility-audit"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('code');
            }}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            Audit Scorecard
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleStartPipeline}
            disabled={isBusy}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {artifactState.stage === 'idle' ? 'Run Novelty Audit' : 'Re-Run Novelty Audit'}
          </button>
        </div>
      </header>

      <PipelineStepper
        stage={artifactState.stage}
        healingAttempt={artifactState.healing_attempt}
      />

      <div className="flex flex-1 flex-col lg:flex-row">
        <WorkspaceSidebar
          dropboxPath={dropboxPath}
          setDropboxPath={setDropboxPath}
          dropboxToken={dropboxToken}
          setDropboxToken={setDropboxToken}
          githubToken={githubToken}
          setGithubToken={setGithubToken}
          selectedSkills={selectedSkills}
          onToggleSkill={handleToggleSkill}
          onAddCustomSkill={handleAddCustomSkill}
          documents={documents}
          onAddDocuments={handleAddDocuments}
          onRemoveDocument={handleRemoveDocument}
          onStartPipeline={handleStartPipeline}
          isBusy={isBusy}
          validationError={validationError}
        />

        <main className="flex-1 p-6 space-y-6 overflow-y-auto">
          {artifactState.stage === 'idle' && (
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-6">
              <div className="max-w-3xl">
                <h1 className="text-2xl font-bold tracking-tight text-slate-100 text-balance">
                  Autonomous Capstone Ideation & Research Reproducibility Engine
                </h1>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Turn dumped Dropbox reference PDFs and rough notes into novel, empirically verified PyTorch repositories. Paper2Push executes a deterministic 5-stage LangGraph Finite State Machine with a shared <code className="text-indigo-300">ArtifactState</code> Blackboard, pauses at a Human-in-the-Loop checkpoint for combinatorial tech-stack upgrades, and self-heals <code className="text-indigo-300">python train.py --dry-run</code> inside an isolated sandbox.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3.5">
                    <div className="font-semibold text-slate-100">01. Novelty & Overlap Audit</div>
                    <p className="mt-1 text-slate-400">
                      Extracts mathematical formulations with PyMuPDF and cross-checks Semantic Scholar & GitHub Search APIs.
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3.5">
                    <div className="font-semibold text-slate-100">02. HITL Combinatorial Gate</div>
                    <p className="mt-1 text-slate-400">
                      Matches baseline gaps against your declared skill tags and pauses at <code className="text-amber-300">interrupt_before</code> for approval.
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3.5">
                    <div className="font-semibold text-slate-100">03. Self-Healing Dry-Run</div>
                    <p className="mt-1 text-slate-400">
                      Synthesizes Mahalanobis-separated Gaussian clusters, patches Type I–IV tracebacks, and verifies monotonic loss decrease.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {artifactState.novelty_report && artifactState.proposed_blueprints.length > 0 && (
            <section id="hitl-blueprints" aria-label="Novelty Report and Blueprint Gate">
              <HitlReviewPanel
                noveltyReport={artifactState.novelty_report}
                blueprints={artifactState.proposed_blueprints}
                isAwaitingApproval={artifactState.stage === 'awaiting_approval'}
                onApproveAndGenerate={handleApproveAndGenerate}
                isSubmitting={isApproving}
              />
            </section>
          )}

          <section id="sandbox-code" aria-label="Code Explorer and Execution Console">
            <CodeAuditWorkspace
              runId={runId}
              generatedFiles={artifactState.generated_files}
              logs={artifactState.logs}
              scorecard={artifactState.audit_scorecard}
              healingHistory={artifactState.healing_history}
              githubRepoUrl={artifactState.github_repo_url}
              onPushToGitHub={handlePushToGitHub}
              isPushingGitHub={isPushingGitHub}
              pushMessage={pushMessage}
            />
          </section>
        </main>
      </div>
    </div>
  );
}
