import React, { useState, useEffect, useRef } from 'react';
import { Link2, GraduationCap } from 'lucide-react';
import { PromptComposer } from './components/PromptComposer';
import { RunStreamPane } from './components/RunStreamPane';
import { ArtifactCanvasPane, CanvasTab } from './components/ArtifactCanvasPane';
import { PipelineStepper } from './components/PipelineStepper';
import { IntegrationsModal } from './components/IntegrationsModal';
import { BlackboardDrawer } from './components/BlackboardDrawer';
import {
  ArtifactState,
  ProjectBlueprint,
  UploadedDoc,
} from './utils/pipelineLogic';

const INITIAL_SKILLS = ['Python', 'PyTorch', 'FastAPI'];

function detectSkillsFromPrompt(prompt: string, current: string[]): string[] {
  const candidates = [
    'PyTorch',
    'FastAPI',
    'OpenCV',
    'YOLO',
    'Transformers',
    'Scikit-Learn',
    'ONNX',
    'Docker',
  ];
  const lower = prompt.toLowerCase();
  const next = [...current];
  for (const skill of candidates) {
    if (lower.includes(skill.toLowerCase()) && !next.includes(skill)) {
      next.push(skill);
    }
  }
  return next;
}

export default function App() {
  const [runId, setRunId] = useState<string>(() => `run-${Math.random().toString(36).slice(2, 8)}`);
  const [promptText, setPromptText] = useState<string>('');
  const [dropboxPath, setDropboxPath] = useState<string>('');
  const [dropboxToken, setDropboxToken] = useState<string>('');
  const [githubToken, setGithubToken] = useState<string>('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>(INITIAL_SKILLS);
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [isApproving, setIsApproving] = useState<boolean>(false);
  const [isPushingGitHub, setIsPushingGitHub] = useState<boolean>(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [vivaMode, setVivaMode] = useState<boolean>(false);
  const [canvasTab, setCanvasTab] = useState<CanvasTab>('files');
  const [isConnectionsOpen, setIsConnectionsOpen] = useState<boolean>(false);
  const [isBlackboardOpen, setIsBlackboardOpen] = useState<boolean>(false);
  const [prePatchFiles, setPrePatchFiles] = useState<Record<string, string>>({});

  const [artifactState, setArtifactState] = useState<ArtifactState>({
    run_id: runId,
    raw_documents: [],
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
          const incoming = msg.state as ArtifactState;
          setArtifactState(incoming);
          if (
            incoming.stage === 'self_healing' &&
            incoming.healing_attempt === 1 &&
            Object.keys(incoming.generated_files).length > 0
          ) {
            setPrePatchFiles(incoming.generated_files);
          }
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

  const handleAddDocuments = (newDocs: UploadedDoc[]) => {
    setDocuments((prev) => [...prev, ...newDocs]);
    setValidationError(null);
  };

  const handleRemoveDocument = (index: number) => {
    setDocuments((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleResetRun = () => {
    const nextRunId = `run-${Math.random().toString(36).slice(2, 8)}`;
    setRunId(nextRunId);
    setValidationError(null);
    setPushMessage(null);
    setPrePatchFiles({});
    setCanvasTab('files');
    setArtifactState({
      run_id: nextRunId,
      raw_documents: [],
      student_skills: selectedSkills,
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
  };

  const handleStartPipeline = async () => {
    const trimmedPrompt = promptText.trim();
    if (!trimmedPrompt && documents.length === 0 && !dropboxPath.trim()) {
      setValidationError('Describe your project idea, paste an arXiv link, or attach a PDF/note.');
      return;
    }

    const mergedSkills = detectSkillsFromPrompt(trimmedPrompt, selectedSkills);
    setSelectedSkills(mergedSkills);

    const requestDocs: UploadedDoc[] = [...documents];
    if (trimmedPrompt) {
      requestDocs.unshift({
        name: 'user_prompt.md',
        content: trimmedPrompt,
      });
    }

    setValidationError(null);
    setIsBusy(true);
    setPushMessage(null);
    setPrePatchFiles({});
    setCanvasTab('logs');

    setArtifactState((prev) => ({
      ...prev,
      stage: 'running_agent_1',
      raw_documents: requestDocs,
      student_skills: mergedSkills,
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
    }));

    try {
      const response = await fetch('/api/pipeline/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          run_id: runId,
          dropbox_path: dropboxPath || undefined,
          dropbox_token: dropboxToken || undefined,
          github_token: githubToken || undefined,
          student_skills: mergedSkills,
          documents: requestDocs,
        }),
      });
      const data = await response.json();
      if (data.state) {
        setArtifactState(data.state);
      }
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Failed to start prior-art search.'
      );
      setArtifactState((prev) => ({ ...prev, stage: 'idle' }));
    } finally {
      setIsBusy(false);
    }
  };

  const handleApproveAndBuild = async (
    approvedBlueprint: ProjectBlueprint,
    simulateSelfHealing: boolean
  ) => {
    setIsApproving(true);
    setPushMessage(null);
    setCanvasTab('files');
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
      }
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Failed to synthesize and test repository.'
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
          data.error || 'Open Connections in the top right to add a GitHub PAT.'
        );
      } else if (data.github_repo_url) {
        setArtifactState(data.state);
        setPushMessage(`Pushed repository to ${data.github_repo_url}`);
      }
    } catch (err) {
      setPushMessage(err instanceof Error ? err.message : 'GitHub push error.');
    } finally {
      setIsPushingGitHub(false);
    }
  };

  const isStartScreen = artifactState.stage === 'idle' && !isBusy;

  return (
    <div className="min-h-screen flex flex-col bg-[#EFECE4] text-[#191816]">
      <header className="p2p-chrome-bar flex items-center justify-between gap-4 px-4 lg:px-6 py-3">
        <div className="flex items-center gap-3">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleResetRun();
            }}
            className="font-editorial text-xl font-semibold tracking-tight text-[#191816] whitespace-nowrap"
          >
            Paper2Push
          </a>
          {vivaMode && (
            <span className="hidden sm:inline-block rounded-[4px] border border-[#C6BFAF] bg-[#F7F5EF] px-2 py-0.5 font-mono-tech text-[11px] text-[#5C5850]">
              {runId}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsConnectionsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#C6BFAF] bg-[#F7F5EF] px-3 py-1.5 text-xs font-medium text-[#191816] hover:bg-[#FBF9F4] transition-colors whitespace-nowrap"
          >
            <Link2 className="h-3.5 w-3.5 text-[#266674]" aria-hidden="true" />
            <span>Connections</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={vivaMode}
            onClick={() => setVivaMode(!vivaMode)}
            className={`inline-flex items-center gap-1.5 rounded-[5px] border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              vivaMode
                ? 'border-[#191816] bg-[#191816] text-[#F7F5EF]'
                : 'border-[#C6BFAF] bg-[#F7F5EF] text-[#5C5850] hover:text-[#191816]'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Technical / Viva Mode</span>
          </button>
        </div>
      </header>

      {vivaMode && (
        <PipelineStepper
          stage={artifactState.stage}
          healingAttempt={artifactState.healing_attempt}
          onOpenBlackboard={() => setIsBlackboardOpen(true)}
        />
      )}

      <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 lg:px-6 py-5">
        {isStartScreen ? (
          <PromptComposer
            promptText={promptText}
            setPromptText={setPromptText}
            selectedSkills={selectedSkills}
            onToggleSkill={handleToggleSkill}
            onSetSkills={setSelectedSkills}
            documents={documents}
            onAddDocuments={handleAddDocuments}
            onRemoveDocument={handleRemoveDocument}
            onStartPipeline={handleStartPipeline}
            isBusy={isBusy}
            validationError={validationError}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] items-start">
            <RunStreamPane
              promptText={promptText}
              state={artifactState}
              isBusy={isBusy}
              isApproving={isApproving}
              vivaMode={vivaMode}
              onApproveAndBuild={handleApproveAndBuild}
              onResetRun={handleResetRun}
              onOpenExportTab={() => setCanvasTab('export')}
            />

            <ArtifactCanvasPane
              state={artifactState}
              prePatchFiles={prePatchFiles}
              activeTab={canvasTab}
              onSelectTab={setCanvasTab}
              vivaMode={vivaMode}
              onPushToGitHub={handlePushToGitHub}
              isPushingGitHub={isPushingGitHub}
              pushMessage={pushMessage}
            />
          </div>
        )}
      </main>

      <IntegrationsModal
        isOpen={isConnectionsOpen}
        onClose={() => setIsConnectionsOpen(false)}
        dropboxPath={dropboxPath}
        setDropboxPath={setDropboxPath}
        dropboxToken={dropboxToken}
        setDropboxToken={setDropboxToken}
        githubToken={githubToken}
        setGithubToken={setGithubToken}
      />

      <BlackboardDrawer
        isOpen={isBlackboardOpen}
        onClose={() => setIsBlackboardOpen(false)}
        state={artifactState}
      />
    </div>
  );
}
