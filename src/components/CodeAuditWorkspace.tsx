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
  overlapPercentage?: number;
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
  overlapPercentage = 62.5,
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

  const renderSyntaxHighlightedLine = (line: string, idx: number) => {
    const trimmed = line.trim();
    const isKeyword = /^(import|from|class|def|return|for|if|elif|else|raise|yield)\b/.test(trimmed);
    const isHeader = trimmed.startsWith('#') || trimmed.startsWith('@');

    return (
      <div key={idx} className="table-row hover:bg-white/[0.04]">
        <span className="table-cell select-none pr-4 text-right font-mono text-[11px] text-[#56829E] tabular-nums">
          {idx + 1}
        </span>
        <span
          className={`table-cell whitespace-pre font-mono ${
            isHeader
              ? 'text-[#38BDF8] font-semibold'
              : isKeyword
              ? 'text-[#5EEAD4]'
              : 'text-[#E6F4FA]'
          }`}
        >
          {line || ' '}
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {scorecard && (
        <div className="editorial-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#B7D3E3] bg-[#DFEDF5]/70 px-6 py-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#0D7A6C]" aria-hidden="true" />
                <h2 className="text-lg font-semibold tracking-tight text-[#0B2031]">
                  Agent 5 — Empirical Validity &amp; Reproducibility Scorecard
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#3F637A]">
                Verified inside isolated sandbox (<code className="font-mono text-[#0284C7]">python3 train.py --dry-run</code>) with Mahalanobis-separated synthetic clusters.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {githubRepoUrl ? (
                <a
                  href={githubRepoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="editorial-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0"
                >
                  <span>View Pushed GitHub Repo</span>
                  <ExternalLink className="h-3.5 w-3.5 text-[#0284C7]" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onPushToGitHub}
                  disabled={isPushingGitHub}
                  className="editorial-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <GitBranch className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
                  <span>{isPushingGitHub ? 'Pushing to GitHub...' : 'Push to GitHub'}</span>
                </button>
              )}

              <a
                href={`/api/pipeline/${runId}/download-zip`}
                download={`paper2push-${runId}.zip`}
                className="editorial-btn-primary inline-flex items-center gap-1.5 px-5 py-2 font-mono text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download ZIP</span>
              </a>
            </div>
          </div>

          {pushMessage && (
            <div className="border-b border-[#B7D3E3] bg-[#EDF5F9] px-6 py-2.5 font-mono text-xs text-[#0284C7]">
              {pushMessage}
            </div>
          )}

          <div className="grid grid-cols-1 divide-y divide-[#B7D3E3] sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
            <div className="p-5">
              <span className="font-mono text-xs font-semibold tracking-wider uppercase text-[#3F637A]">
                Reproducibility Index
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold text-[#0D7A6C] tabular-nums">
                  {scorecard.composite_index}
                </span>
                <span className="font-mono text-xs text-[#3F637A]">/ 100</span>
              </div>
              <span className="mt-1.5 inline-block rounded-sm border border-[#0D7A6C]/40 bg-[#0D7A6C]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0D7A6C]">
                VERIFIED BUILD
              </span>
            </div>

            <div className="p-5">
              <span className="font-mono text-xs font-semibold tracking-wider uppercase text-[#3F637A]">
                Novelty Overlap Score
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold text-[#0B2031] tabular-nums">
                  {scorecard.novelty_coverage_score}
                </span>
                <span className="font-mono text-xs text-[#3F637A]">/ 100</span>
              </div>
              <span className="mt-1.5 block font-mono text-[11px] text-[#3F637A] tabular-nums">
                Baseline Overlap: {overlapPercentage}%
              </span>
            </div>

            <div className="p-5">
              <span className="font-mono text-xs font-semibold tracking-wider uppercase text-[#3F637A]">
                Self-Healing Attempts
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold text-[#0284C7] tabular-nums">
                  {scorecard.healing_attempts_used}
                </span>
                <span className="font-mono text-xs text-[#3F637A]">/ 5 MAX</span>
              </div>
              <span className="mt-1.5 block font-mono text-[11px] text-[#3F637A] tabular-nums">
                Stability Score: {scorecard.build_stability_score}/100
              </span>
            </div>

            <div className="p-5">
              <span className="font-mono text-xs font-semibold tracking-wider uppercase text-[#3F637A]">
                Monotonic Convergence
              </span>
              <div className="mt-2 flex items-center gap-1.5 font-mono text-sm font-bold text-[#0D7A6C]">
                <CheckCircle className="h-4 w-4 shrink-0" />
                <span>{scorecard.monotonic_loss_verified ? 'MONOTONIC VERIFIED' : 'CHECKED'}</span>
              </div>
              <span className="mt-2 block font-mono text-xs font-medium text-[#0B2031] tabular-nums">
                {scorecard.epoch_losses.map((e) => e.loss.toFixed(3)).join(' → ')}
              </span>
            </div>

            <div className="p-5">
              <span className="font-mono text-xs font-semibold tracking-wider uppercase text-[#3F637A]">
                Trainable Parameters
              </span>
              <div className="mt-2 font-mono text-3xl font-bold text-[#0B2031] tabular-nums">
                {scorecard.trainable_parameters.toLocaleString()}
              </div>
              <span className="mt-1.5 block font-mono text-[11px] text-[#3F637A]">
                Active Gradient Tensors
              </span>
            </div>
          </div>
        </div>
      )}

      {healingHistory.length > 0 && (
        <div className="editorial-card p-5">
          <div className="flex items-center justify-between border-b border-[#B7D3E3] pb-3">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-[#C2410C]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#0B2031]">
                Agent 4 — Self-Healing Execution Sandbox Diagnostics
              </h3>
            </div>
            <span className="rounded-sm border border-[#C2410C]/50 bg-[#C2410C]/15 px-2.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#C2410C]">
              SELF-HEALING RETRY NOTICE
            </span>
          </div>

          <div className="mt-3.5 space-y-3">
            {healingHistory.map((item) => (
              <div
                key={item.attempt}
                className="rounded-sm border border-[#B7D3E3] bg-[#EDF5F9] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-sm border border-[#BE123C]/50 bg-[#BE123C]/15 px-2.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#BE123C]">
                    Attempt {item.attempt}/5 · {item.error_bucket}
                  </span>
                  <span className="rounded-sm border border-[#0D7A6C]/40 bg-[#0D7A6C]/15 px-2.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#0D7A6C]">
                    Patched {item.patched_file} → Exit Code 0
                  </span>
                </div>
                <p className="mt-2.5 font-medium text-[#0B2031]">{item.patch_explanation}</p>
                <pre className="espresso-well mt-2.5 overflow-x-auto p-3 font-mono text-xs text-[#E6F4FA]">
                  {item.traceback_excerpt}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="editorial-card xl:col-span-7 flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B7D3E3] bg-[#DFEDF5] px-4 py-2.5">
            <div
              className="flex flex-wrap items-center gap-1"
              role="tablist"
              aria-label="Generated Repository Files"
            >
              {(availableFiles.length > 0 ? availableFiles : FILE_ORDER.slice(0, 5)).map(
                (filename) => {
                  const isSelected = filename === currentFileKey;
                  return (
                    <button
                      key={filename}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveTab(filename)}
                      className={`rounded-sm border px-3 py-1 font-mono text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'border-[#0B3C5D] bg-[#0B3C5D] text-[#F7FBFE]'
                          : 'border-[#B7D3E3] bg-[#D2E6F2] text-[#0B2031] hover:bg-[#B7D3E3]/70'
                      }`}
                    >
                      {filename}
                    </button>
                  );
                }
              )}
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              disabled={!currentCode}
              className="editorial-btn-secondary inline-flex items-center gap-1.5 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#0D7A6C]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#0284C7]" />
              )}
              <span>{copied ? 'Copied' : 'Copy File'}</span>
            </button>
          </div>

          <div className="espresso-well m-4 max-h-[480px] min-h-[340px] overflow-auto p-4">
            {currentCode ? (
              <div className="table w-full font-mono text-xs leading-relaxed">
                {currentCode
                  .split('\n')
                  .map((line, idx) => renderSyntaxHighlightedLine(line, idx))}
              </div>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center text-center font-mono text-xs text-[#7FA6BE]">
                <p>
                  Repository source files populate here once Agent 3 completes synthesis after HITL blueprint approval.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="editorial-card xl:col-span-5 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#B7D3E3] bg-[#DFEDF5] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[#0284C7]" aria-hidden="true" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0B2031]">
                WebSocket Sandbox Stream (/ws/{runId})
              </span>
            </div>
            <span className="editorial-pill px-2.5 py-0.5 tabular-nums">
              {logs.length} EVENTS
            </span>
          </div>

          <div className="espresso-well m-4 max-h-[480px] min-h-[340px] space-y-1.5 overflow-y-auto p-4 font-mono text-xs">
            {logs.length === 0 ? (
              <p className="text-[#7FA6BE]">
                Waiting for pipeline trigger... Click &quot;Analyze &amp; Check Novelty&quot; to launch the LangGraph FSM.
              </p>
            ) : (
              logs.map((entry, idx) => {
                const isSandbox = entry.includes('[Sandbox stdout]');
                const isWarning =
                  entry.includes('Attempt 1 exited') || entry.includes('interrupt_before');
                const isVerified =
                  entry.includes('Composite Index:') || entry.includes('exit code 0');

                return (
                  <div
                    key={idx}
                    className={`leading-relaxed ${
                      isSandbox
                        ? 'text-[#5EEAD4]'
                        : isWarning
                        ? 'text-[#FDBA74]'
                        : isVerified
                        ? 'text-[#38BDF8] font-semibold'
                        : 'text-[#E6F4FA]'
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
