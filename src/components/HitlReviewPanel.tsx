import React, { useState, useEffect } from 'react';
import {
  ExternalLink,
  Check,
  Edit3,
  ArrowRight,
  Layers,
  GitCompare,
} from 'lucide-react';
import { NoveltyReport, ProjectBlueprint } from '../utils/pipelineLogic';

interface HitlReviewPanelProps {
  noveltyReport: NoveltyReport;
  blueprints: ProjectBlueprint[];
  isAwaitingApproval: boolean;
  onApproveAndGenerate: (editedBlueprint: ProjectBlueprint, simulateSelfHealing: boolean) => void;
  isSubmitting: boolean;
}

export const HitlReviewPanel: React.FC<HitlReviewPanelProps> = ({
  noveltyReport,
  blueprints,
  isAwaitingApproval,
  onApproveAndGenerate,
  isSubmitting,
}) => {
  const [selectedId, setSelectedId] = useState<string>(blueprints[0]?.id || 'bp-1');
  const [editableTitle, setEditableTitle] = useState('');
  const [editableStack, setEditableStack] = useState('');
  const [editableArchitecture, setEditableArchitecture] = useState('');
  const [editableDataset, setEditableDataset] = useState('');
  const [editableSummary, setEditableSummary] = useState('');
  const [editorMode, setEditorMode] = useState<'form' | 'json'>('form');
  const [rawJsonText, setRawJsonText] = useState('');
  const [simulateSelfHealing, setSimulateSelfHealing] = useState(true);

  const currentBlueprint = blueprints.find((b) => b.id === selectedId) || blueprints[0];

  useEffect(() => {
    if (currentBlueprint) {
      setEditableTitle(currentBlueprint.title);
      setEditableStack(currentBlueprint.tech_stack_combination.join(', '));
      setEditableArchitecture(currentBlueprint.model_architecture);
      setEditableDataset(currentBlueprint.dataset_strategy);
      setEditableSummary(currentBlueprint.summary_markdown);
      setRawJsonText(JSON.stringify(currentBlueprint, null, 2));
    }
  }, [selectedId, currentBlueprint]);

  const handleSubmitApproval = () => {
    if (!currentBlueprint) return;

    if (editorMode === 'json') {
      try {
        const parsed = JSON.parse(rawJsonText) as ProjectBlueprint;
        onApproveAndGenerate(parsed, simulateSelfHealing);
        return;
      } catch {
        setEditorMode('form');
      }
    }

    const updatedBlueprint: ProjectBlueprint = {
      ...currentBlueprint,
      title: editableTitle.trim() || currentBlueprint.title,
      tech_stack_combination: editableStack
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      model_architecture: editableArchitecture.trim() || currentBlueprint.model_architecture,
      dataset_strategy: editableDataset.trim() || currentBlueprint.dataset_strategy,
      summary_markdown: editableSummary.trim() || currentBlueprint.summary_markdown,
    };

    onApproveAndGenerate(updatedBlueprint, simulateSelfHealing);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="editorial-card xl:col-span-5 flex flex-col justify-between p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B7D3E3] pb-3.5">
              <div className="flex items-center gap-2">
                <GitCompare className="h-4 w-4 text-[#0284C7]" aria-hidden="true" />
                <h2 className="text-base font-semibold tracking-tight text-[#0B2031]">
                  Existing Projects Found
                </h2>
              </div>
              <span className="editorial-pill px-2.5 py-0.5 tabular-nums">
                {noveltyReport.overlap_percentage}% OVERLAP
              </span>
            </div>

            <p className="mt-3 text-xs text-[#0B2031] leading-relaxed">
              {noveltyReport.problem_statement}
            </p>

            <div className="mt-3 rounded-sm border border-[#B7D3E3] bg-[#EDF5F9] px-3 py-2 font-mono text-[11px] text-[#0369A1]">
              Objective: {noveltyReport.mathematical_formulation}
            </div>

            <div className="mt-4 space-y-3">
              {noveltyReport.existing_works.map((work, i) => {
                const similarityPct = Math.max(48, Math.round(78 - i * 7));
                return (
                  <div
                    key={i}
                    className="rounded-sm border border-[#B7D3E3] bg-[#EDF5F9]/70 p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <a
                        href={work.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#0284C7] hover:underline"
                      >
                        <span className="line-clamp-1">{work.title}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <span className="editorial-pill px-2 py-0.5 text-[10px] whitespace-nowrap shrink-0">
                        {work.source}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="flex-1">
                        <div className="flex items-center justify-between font-mono text-[10px] text-[#3F637A]">
                          <span>BASELINE SIMILARITY</span>
                          <span className="font-semibold text-[#0369A1] tabular-nums">
                            {similarityPct}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#D2E6F2]">
                          <div
                            className="h-full bg-[#0284C7]"
                            style={{ width: `${similarityPct}%` }}
                          />
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[#3F637A] tabular-nums whitespace-nowrap shrink-0">
                        {work.year_or_stars}
                      </span>
                    </div>

                    <div className="mt-2.5 grid grid-cols-1 gap-1.5 border-t border-[#B7D3E3] pt-2 text-[11px]">
                      <div>
                        <span className="font-semibold text-[#3F637A]">Solved Baseline: </span>
                        <span className="text-[#0B2031]">{work.solved_aspects}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-[#0369A1]">Remaining Technical Gap: </span>
                        <span className="text-[#0B2031]">{work.technical_gap}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="editorial-modal-surface xl:col-span-7 flex flex-col justify-between p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B7D3E3] pb-3.5">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#0284C7]" aria-hidden="true" />
                <h2 className="text-base font-semibold tracking-tight text-[#0B2031]">
                  Agent 2 — 3 Combinatorial Upgrade Blueprints (HITL Gate)
                </h2>
              </div>
              <span
                className={`rounded-sm border px-2.5 py-0.5 font-mono text-xs font-semibold tracking-wider uppercase whitespace-nowrap shrink-0 ${
                  isAwaitingApproval
                    ? 'border-[#0284C7]/50 bg-[#0284C7]/15 text-[#0369A1]'
                    : 'border-[#0D7A6C]/40 bg-[#0D7A6C]/15 text-[#0D7A6C]'
                }`}
              >
                {isAwaitingApproval ? 'HITL Gate: Awaiting Approval' : 'Blueprint Approved'}
              </span>
            </div>

            <p className="mt-2.5 text-xs text-[#3F637A]">
              LangGraph execution paused at{' '}
              <code className="font-mono font-semibold text-[#0284C7]">interrupt_before</code>.
              Select one of the 3 ranked blueprints below, adjust the plan text or stack, and click{' '}
              <strong className="text-[#0B2031]">Approve &amp; Build Code</strong>.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {blueprints.map((bp) => {
                const isSelected = bp.id === selectedId;
                return (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => setSelectedId(bp.id)}
                    className={`flex flex-col justify-between rounded-sm border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-[#0284C7] bg-[#EDF5F9]'
                        : 'border-[#B7D3E3] bg-[#F7FBFE] hover:border-[#6E97B0]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="editorial-pill px-2 py-0.5 text-[11px]">
                          RANK #{bp.rank}
                        </span>
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#0D7A6C] uppercase">
                            <Check className="h-3.5 w-3.5" /> Selected
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2.5 text-sm font-semibold text-[#0B2031] leading-snug">
                        {bp.title}
                      </h3>
                      <p className="mt-2 text-xs text-[#3F637A] leading-relaxed">
                        {bp.novelty_delta}
                      </p>
                    </div>

                    <div className="mt-3.5 border-t border-[#B7D3E3] pt-2.5">
                      <div className="flex flex-wrap gap-1">
                        {bp.tech_stack_combination.map((sk) => (
                          <span
                            key={sk}
                            className="rounded-sm border border-[#0284C7]/40 bg-[#0284C7]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0369A1]"
                          >
                            [{sk}]
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 rounded-sm border border-[#B7D3E3] bg-[#EDF5F9] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B7D3E3] pb-3">
                <div className="flex items-center gap-2">
                  <Edit3 className="h-4 w-4 text-[#0284C7]" aria-hidden="true" />
                  <h3 className="text-xs font-semibold tracking-wider uppercase font-mono text-[#0B2031]">
                    Interactive Blueprint Specification Editor
                  </h3>
                </div>

                <div className="flex items-center gap-1 rounded-sm border border-[#B7D3E3] bg-[#DFEDF5] p-1">
                  <button
                    type="button"
                    onClick={() => setEditorMode('form')}
                    className={`rounded-sm px-3 py-1 font-mono text-xs font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0 ${
                      editorMode === 'form'
                        ? 'bg-[#0B3C5D] text-[#F7FBFE]'
                        : 'text-[#3F637A] hover:text-[#0B2031]'
                    }`}
                  >
                    Structured Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('json')}
                    className={`rounded-sm px-3 py-1 font-mono text-xs font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0 ${
                      editorMode === 'json'
                        ? 'bg-[#0B3C5D] text-[#F7FBFE]'
                        : 'text-[#3F637A] hover:text-[#0B2031]'
                    }`}
                  >
                    Raw JSON
                  </button>
                </div>
              </div>

              {editorMode === 'form' ? (
                <div className="mt-3.5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  <div>
                    <label
                      htmlFor="bp-title-input"
                      className="block font-mono text-[11px] font-semibold tracking-wider uppercase text-[#3F637A]"
                    >
                      Blueprint Title
                    </label>
                    <input
                      id="bp-title-input"
                      type="text"
                      value={editableTitle}
                      onChange={(e) => setEditableTitle(e.target.value)}
                      className="mt-1 w-full rounded-sm border border-[#B7D3E3] bg-[#F7FBFE] px-3 py-2 text-xs text-[#0B2031] focus:border-[#0284C7] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bp-stack-input"
                      className="block font-mono text-[11px] font-semibold tracking-wider uppercase text-[#3F637A]"
                    >
                      Combinatorial Tech Stack (comma-separated)
                    </label>
                    <input
                      id="bp-stack-input"
                      type="text"
                      value={editableStack}
                      onChange={(e) => setEditableStack(e.target.value)}
                      className="mt-1 w-full rounded-sm border border-[#B7D3E3] bg-[#F7FBFE] px-3 py-2 font-mono text-xs text-[#0369A1] focus:border-[#0284C7] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bp-arch-input"
                      className="block font-mono text-[11px] font-semibold tracking-wider uppercase text-[#3F637A]"
                    >
                      Model Architecture Specification
                    </label>
                    <input
                      id="bp-arch-input"
                      type="text"
                      value={editableArchitecture}
                      onChange={(e) => setEditableArchitecture(e.target.value)}
                      className="mt-1 w-full rounded-sm border border-[#B7D3E3] bg-[#F7FBFE] px-3 py-2 text-xs text-[#0B2031] focus:border-[#0284C7] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bp-dataset-input"
                      className="block font-mono text-[11px] font-semibold tracking-wider uppercase text-[#3F637A]"
                    >
                      Synthetic Dataset Strategy (Mahalanobis Separation)
                    </label>
                    <input
                      id="bp-dataset-input"
                      type="text"
                      value={editableDataset}
                      onChange={(e) => setEditableDataset(e.target.value)}
                      className="mt-1 w-full rounded-sm border border-[#B7D3E3] bg-[#F7FBFE] px-3 py-2 text-xs text-[#0B2031] focus:border-[#0284C7] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor="bp-summary-input"
                      className="block font-mono text-[11px] font-semibold tracking-wider uppercase text-[#3F637A]"
                    >
                      Implementation Plan &amp; Markdown Notes
                    </label>
                    <textarea
                      id="bp-summary-input"
                      rows={2}
                      value={editableSummary}
                      onChange={(e) => setEditableSummary(e.target.value)}
                      className="mt-1 w-full rounded-sm border border-[#B7D3E3] bg-[#F7FBFE] p-2.5 text-xs text-[#0B2031] focus:border-[#0284C7] focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-3.5">
                  <label
                    htmlFor="bp-raw-json"
                    className="block font-mono text-[11px] font-semibold tracking-wider uppercase text-[#3F637A]"
                  >
                    Blueprint JSON Payload
                  </label>
                  <textarea
                    id="bp-raw-json"
                    rows={8}
                    value={rawJsonText}
                    onChange={(e) => setRawJsonText(e.target.value)}
                    className="espresso-well mt-1 w-full p-3 font-mono text-xs focus:outline-none"
                  />
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#B7D3E3] pt-3.5">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#0369A1]">
                  <input
                    type="checkbox"
                    checked={simulateSelfHealing}
                    onChange={(e) => setSimulateSelfHealing(e.target.checked)}
                    className="rounded-sm border-[#6E97B0] text-[#0284C7] focus:ring-[#0284C7]"
                  />
                  <span>
                    Inject Type II Tensor Dimension Mismatch on Attempt 1 to verify Self-Healing loop
                  </span>
                </label>

                <button
                  type="button"
                  onClick={handleSubmitApproval}
                  disabled={isSubmitting}
                  className="editorial-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <span>
                    {isSubmitting ? 'Synthesizing & Self-Healing...' : 'Approve & Build Code'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
