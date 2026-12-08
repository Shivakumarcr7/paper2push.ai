import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, Play } from 'lucide-react';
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
        return;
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
      setValidationError(
        'Please upload at least one reference PDF/note or specify a Dropbox folder path.'
      );
      return;
    }
    if (selectedSkills.length === 0) {
      setValidationError(
        'Please select at least one technical skill tag for combinatorial capability matching.'
      );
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
        setPushMessage(
          data.error || 'Provide a valid GitHub PAT in the left panel to push directly.'
        );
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

  const matchedSkillsFromBlueprints = Array.from(
    new Set(
      artifactState.proposed_blueprints.flatMap((bp) => bp.tech_stack_combination)
    )
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#EDF5F9] text-[#0B2031]">
      <header className="flex items-center justify-between gap-8 border-b border-[#B7D3E3] bg-[#DFEDF5] px-6 py-3.5">
        <a
          href="#top"
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0B2031] whitespace-nowrap shrink-0"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-sm border border-[#0B3C5D] bg-[#0B3C5D] text-[#F7FBFE]">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span>Paper2Push</span>
        </a>

        <nav
          aria-label="Workspace Sections"
          className="hidden md:flex items-center gap-2"
        >
          <a
            href="#novelty-gate"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('overview');
            }}
            className={`rounded-sm px-3 py-1 font-mono text-xs font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'overview'
                ? 'border border-[#B7D3E3] bg-[#D2E6F2] text-[#0B2031]'
                : 'text-[#3F637A] hover:text-[#0B2031]'
            }`}
          >
            01. Novelty Auditor
          </a>
          <a
            href="#hitl-blueprints"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('blueprint');
            }}
            className={`rounded-sm px-3 py-1 font-mono text-xs font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'blueprint'
                ? 'border border-[#B7D3E3] bg-[#D2E6F2] text-[#0B2031]'
                : 'text-[#3F637A] hover:text-[#0B2031]'
            }`}
          >
            02. Blueprint Gate
          </a>
          <a
            href="#sandbox-code"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('code');
            }}
            className={`rounded-sm px-3 py-1 font-mono text-xs font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'code'
                ? 'border border-[#B7D3E3] bg-[#D2E6F2] text-[#0B2031]'
                : 'text-[#3F637A] hover:text-[#0B2031]'
            }`}
          >
            03. Code &amp; Sandbox
          </a>
          <span className="editorial-pill px-2.5 py-1 whitespace-nowrap shrink-0">
            {artifactState.sandbox_passed ? 'SANDBOX: VERIFIED' : 'SANDBOX: READY'}
          </span>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleStartPipeline}
            disabled={isBusy}
            className="editorial-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {artifactState.stage === 'idle' ? 'Run Novelty Audit' : 'Re-Run Novelty Audit'}
            </span>
          </button>
        </div>
      </header>

      <PipelineStepper
        stage={artifactState.stage}
        healingAttempt={artifactState.healing_attempt}
        healingHistory={artifactState.healing_history}
      />

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
        <WorkspaceSidebar
          dropboxPath={dropboxPath}
          setDropboxPath={setDropboxPath}
          dropboxToken={dropboxToken}
          setDropboxToken={setDropboxToken}
          githubToken={githubToken}
          setGithubToken={setGithubToken}
          selectedSkills={selectedSkills}
          matchedSkills={matchedSkillsFromBlueprints}
          onToggleSkill={handleToggleSkill}
          onAddCustomSkill={handleAddCustomSkill}
          documents={documents}
          onAddDocuments={handleAddDocuments}
          onRemoveDocument={handleRemoveDocument}
          onStartPipeline={handleStartPipeline}
          isBusy={isBusy}
          validationError={validationError}
        />

        <main className="flex-1 space-y-6 p-6 overflow-x-hidden">
          {artifactState.stage === 'idle' && (
            <div className="editorial-card p-6">
              <div className="max-w-3xl">
                <span className="editorial-pill inline-block px-2.5 py-0.5">
                  DETERMINISTIC 5-STAGE LANGGRAPH FSM · WATER &amp; SKY EDITION
                </span>
                <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#0B2031] text-balance sm:text-3xl">
                  Autonomous Capstone Ideation &amp; Research Reproducibility Engine
                </h1>
                <p className="mt-2.5 text-sm text-[#3F637A] leading-relaxed">
                  Turn dumped Dropbox reference PDFs and rough notes into novel, empirically verified PyTorch repositories. Paper2Push orchestrates a 5-stage LangGraph Finite State Machine over a shared{' '}
                  <code className="font-mono font-semibold text-[#0284C7]">ArtifactState</code>{' '}
                  Blackboard, pauses at a Human-in-the-Loop checkpoint for combinatorial tech-stack upgrades, and self-heals{' '}
                  <code className="font-mono font-semibold text-[#0284C7]">python train.py --dry-run</code>{' '}
                  inside an isolated sandbox.
                </p>

                <div className="mt-5 grid grid-cols-1 divide-y divide-[#B7D3E3] border border-[#B7D3E3] bg-[#EDF5F9] sm:grid-cols-3 sm:divide-x sm:divide-y-0 text-xs">
                  <div className="p-4">
                    <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0284C7]">
                      01. Novelty &amp; Overlap Audit
                    </div>
                    <p className="mt-1.5 text-[#3F637A]">
                      Extracts mathematical formulations with PyMuPDF and cross-checks Semantic Scholar &amp; GitHub Search APIs.
                    </p>
                  </div>
                  <div className="p-4">
                    <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0369A1]">
                      02. HITL Combinatorial Gate
                    </div>
                    <p className="mt-1.5 text-[#3F637A]">
                      Matches baseline gaps against your declared skill tags and pauses at{' '}
                      <code className="font-mono font-semibold text-[#0369A1]">interrupt_before</code>{' '}
                      for approval.
                    </p>
                  </div>
                  <div className="p-4">
                    <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0D7A6C]">
                      03. Self-Healing Dry-Run
                    </div>
                    <p className="mt-1.5 text-[#3F637A]">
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
              overlapPercentage={artifactState.novelty_report?.overlap_percentage}
            />
          </section>
        </main>
      </div>
    </div>
  );
}
