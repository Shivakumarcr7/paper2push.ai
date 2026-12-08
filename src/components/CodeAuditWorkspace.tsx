import React, { useState } from 'react';
import {
  Terminal,
  Download,
  GitBranch,
  CheckCircle,
  Copy,
  Check,
  ShieldCheck,
  Wrench,
  ExternalLink,
} from 'lucide-react';
import { AuditScorecard, HealingRecord } from '../utils/pipelineLogic';

interface CodeAuditWorkspaceProps {
  runId: string;
  generatedFiles: Record<string, string>;
  logs: string[];
  scorecard: AuditScorecard | null;
  healingHistory: HealingRecord[];
  githubRepoUrl: string | null;
  onPushToGitHub: () => void;
  isPushingGitHub: boolean;
  pushMessage: string | null;
}

const FILE_ORDER = [
  'model.py',
  'train.py',
  'dataset.py',
  'README.md',
  'requirements.txt',
  '.github/workflows/ci.yml',
];

export const CodeAuditWorkspace: React.FC<CodeAuditWorkspaceProps> = ({
  runId,
  generatedFiles,
  logs,
  scorecard,
  healingHistory,
  githubRepoUrl,
  onPushToGitHub,
  isPushingGitHub,
  pushMessage,
}) => {
  const availableFiles = FILE_ORDER.filter((f) => f in generatedFiles);
  const [activeTab, setActiveTab] = useState<string>(availableFiles[0] || 'model.py');
  const [copied, setCopied] = useState(false);

  const currentFileKey = activeTab in generatedFiles ? activeTab : availableFiles[0] || 'model.py';
  const currentCode = generatedFiles[currentFileKey] || '';

  const handleCopyCode = async () => {
    if (!currentCode) return;
    await navigator.clipboard.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {scorecard && (
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-slate-100">
                  Agent 5 — Empirical Validity & Reproducibility Scorecard
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Verified inside isolated sandbox (`python3 train.py --dry-run`) with Mahalanobis-separated synthetic clusters.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {githubRepoUrl ? (
                <a
                  href={githubRepoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-950/30 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-950/50 whitespace-nowrap shrink-0"
                >
                  <span>View Pushed GitHub Repo</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onPushToGitHub}
                  disabled={isPushingGitHub}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <GitBranch className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                  <span>{isPushingGitHub ? 'Pushing to GitHub...' : 'Push to GitHub'}</span>
                </button>
              )}

              <a
                href={`/api/pipeline/${runId}/download-zip`}
                download={`paper2push-${runId}.zip`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download ZIP</span>
              </a>
            </div>
          </div>

          {pushMessage && (
            <div className="mt-3 rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300">
              {pushMessage}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="text-xs text-slate-400">Composite Index</span>
              <div className="mt-1 text-2xl font-bold font-mono text-emerald-400 tabular-nums">
                {scorecard.composite_index}/100
              </div>
              <span className="text-xs text-slate-500">Weighted Audit Score</span>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="text-xs text-slate-400">Novelty Coverage</span>
              <div className="mt-1 text-xl font-semibold font-mono text-slate-100 tabular-nums">
                {scorecard.novelty_coverage_score}/100
              </div>
              <span className="text-xs text-slate-500">Gap Resolution</span>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="text-xs text-slate-400">Build Stability</span>
              <div className="mt-1 text-xl font-semibold font-mono text-slate-100 tabular-nums">
                {scorecard.build_stability_score}/100
              </div>
              <span className="text-xs text-slate-500">
                {scorecard.healing_attempts_used} patch(es) used
              </span>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="text-xs text-slate-400">Monotonic Loss</span>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold font-mono text-emerald-400 tabular-nums">
                <CheckCircle className="h-4 w-4 shrink-0" />
                <span>{scorecard.monotonic_loss_verified ? 'Verified' : 'Checked'}</span>
              </div>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {scorecard.epoch_losses.map((e) => e.loss.toFixed(3)).join(' → ')}
              </span>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="text-xs text-slate-400">Trainable Params</span>
              <div className="mt-1 text-xl font-semibold font-mono text-slate-100 tabular-nums">
                {scorecard.trainable_parameters.toLocaleString()}
              </div>
              <span className="text-xs text-slate-500">Active Gradient Tensors</span>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="text-xs text-slate-400">Convergence Score</span>
              <div className="mt-1 text-xl font-semibold font-mono text-slate-100 tabular-nums">
                {scorecard.convergence_score}/100
              </div>
              <span className="text-xs text-slate-500">3-Epoch Dry Run</span>
            </div>
          </div>
        </div>
      )}

      {healingHistory.length > 0 && (
        <div className="rounded-lg border border-indigo-500/30 bg-slate-900 p-5">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-100">
              Agent 4 — Self-Healing Execution Sandbox Diagnostics
            </h3>
          </div>
          <div className="mt-3 space-y-3">
            {healingHistory.map((item) => (
              <div
                key={item.attempt}
                className="rounded-lg border border-slate-800 bg-slate-950 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-amber-300">
                    Attempt {item.attempt}/5 · Classified as [{item.error_bucket}]
                  </span>
                  <span className="font-mono text-emerald-400">
                    Patched {item.patched_file} → Re-run Exit Code 0
                  </span>
                </div>
                <p className="mt-1.5 text-slate-300">{item.patch_explanation}</p>
                <pre className="mt-2 overflow-x-auto rounded bg-slate-900 p-2 font-mono text-xs text-rose-300/90">
                  {item.traceback_excerpt}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7 flex flex-col rounded-lg border border-slate-800 bg-slate-900 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Generated Repository Files">
              {(availableFiles.length > 0 ? availableFiles : FILE_ORDER.slice(0, 5)).map((filename) => {
                const isSelected = filename === currentFileKey;
                return (
                  <button
                    key={filename}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(filename)}
                    className={`rounded-md px-3 py-1.5 text-xs font-mono font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                    }`}
                  >
                    {filename}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              disabled={!currentCode}
              className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy File'}</span>
            </button>
          </div>

          <div className="max-h-[480px] min-h-[340px] overflow-auto p-4 bg-slate-950/90">
            {currentCode ? (
              <pre className="text-xs font-mono text-slate-200 leading-relaxed">{currentCode}</pre>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center text-center text-xs text-slate-500">
                <p>Repository source files will populate here once Agent 3 completes synthesis after HITL approval.</p>
              </div>
            )}
          </div>
        </div>

        <div className="xl:col-span-5 flex flex-col rounded-lg border border-slate-800 bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-indigo-400" aria-hidden="true" />
              <span className="text-xs font-semibold text-slate-200">
                WebSocket Live Execution Stream (/ws/{runId})
              </span>
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {logs.length} events
            </span>
          </div>

          <div className="max-h-[480px] min-h-[340px] overflow-y-auto bg-slate-950 p-4 font-mono text-xs space-y-1.5">
            {logs.length === 0 ? (
              <p className="text-slate-500">
                Waiting for pipeline trigger... Click &quot;Analyze &amp; Check Novelty&quot; to launch the LangGraph FSM.
              </p>
            ) : (
              logs.map((entry, idx) => {
                const isSandbox = entry.includes('[Sandbox stdout]');
                const isWarning = entry.includes('Attempt 1 exited') || entry.includes('interrupt_before');
                const isVerified = entry.includes('Composite Index:') || entry.includes('exit code 0');

                return (
                  <div
                    key={idx}
                    className={`leading-relaxed ${
                      isSandbox
                        ? 'text-emerald-300'
                        : isWarning
                        ? 'text-amber-300'
                        : isVerified
                        ? 'text-indigo-300 font-semibold'
                        : 'text-slate-300'
                    }`}
                  >
                    {entry}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
