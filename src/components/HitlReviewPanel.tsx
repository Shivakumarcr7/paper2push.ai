import React, { useState, useEffect } from 'react';
import { ExternalLink, Check, Edit3, ArrowRight } from 'lucide-react';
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
        // Fallback to structured fields if JSON has syntax issues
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
      <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              Agent 1 — Existing-Work & Novelty Audit Report
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Domain: {noveltyReport.domain} · Baseline Overlap: {noveltyReport.overlap_percentage}% ·{' '}
              {noveltyReport.existing_works.length} Semantic Scholar & GitHub Matches
            </p>
          </div>
          <div className="text-xs font-mono text-slate-300">
            Objective: {noveltyReport.mathematical_formulation}
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-200 leading-relaxed">
          {noveltyReport.problem_statement}
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-2 font-medium">Source</th>
                <th className="pb-2 font-medium">Existing Paper / Repository</th>
                <th className="pb-2 font-medium">Metrics / Year</th>
                <th className="pb-2 font-medium">What It Already Solves</th>
                <th className="pb-2 font-medium">Remaining Technical Gap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {noveltyReport.existing_works.map((work, i) => (
                <tr key={i} className="hover:bg-slate-800/30">
                  <td className="py-2.5 pr-3 font-medium text-slate-300 whitespace-nowrap">
                    {work.source}
                  </td>
                  <td className="py-2.5 pr-3">
                    <a
                      href={work.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-indigo-400 hover:underline"
                    >
                      <span>{work.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                    {work.year_or_stars}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300">{work.solved_aspects}</td>
                  <td className="py-2.5 text-amber-300/90">{work.technical_gap}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border border-amber-500/40 bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              Agent 2 — Combinatorial Tech-Upgrade Blueprints (Human-in-the-Loop Gate)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              LangGraph execution paused via <code className="text-amber-300">interrupt_before</code>. Select one of the 3 ranked blueprints, customize its architecture or stack, and approve to resume synthesis.
            </p>
          </div>
          <span className="text-xs font-mono text-amber-300">
            {isAwaitingApproval ? 'CHECKPOINT ACTIVE: AWAITING HUMAN APPROVAL' : 'BLUEPRINT APPROVED'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {blueprints.map((bp) => {
            const isSelected = bp.id === selectedId;
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => setSelectedId(bp.id)}
                className={`flex flex-col justify-between rounded-lg border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-950/25'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono font-semibold text-indigo-400">
                      Rank #{bp.rank} Blueprint
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <Check className="h-3.5 w-3.5" /> Selected
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-100 leading-snug">
                    {bp.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                    {bp.novelty_delta}
                  </p>
                </div>

                <div className="mt-4 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
                  <div>
                    <span className="text-slate-500">Matched Stack:</span>{' '}
                    <span className="font-mono text-slate-200">
                      {bp.tech_stack_combination.join(' · ')}
                    </span>
                  </div>
                  <div className="mt-1">
                    <span className="text-slate-500">Metrics:</span>{' '}
                    <span>{bp.evaluation_metrics.join(' · ')}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 border-t border-slate-800 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Edit3 className="h-4 w-4 text-indigo-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-100">
                Interactive Blueprint Specification Editor
              </h3>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1 border border-slate-800">
              <button
                type="button"
                onClick={() => setEditorMode('form')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  editorMode === 'form'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Structured Plan Editor
              </button>
              <button
                type="button"
                onClick={() => setEditorMode('json')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  editorMode === 'json'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Raw JSON / Markdown
              </button>
            </div>
          </div>

          {editorMode === 'form' ? (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="bp-title-input" className="block text-xs font-medium text-slate-300">
                  Blueprint Title
                </label>
                <input
                  id="bp-title-input"
                  type="text"
                  value={editableTitle}
                  onChange={(e) => setEditableTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="bp-stack-input" className="block text-xs font-medium text-slate-300">
                  Combinatorial Tech Stack (comma-separated)
                </label>
                <input
                  id="bp-stack-input"
                  type="text"
                  value={editableStack}
                  onChange={(e) => setEditableStack(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="bp-arch-input" className="block text-xs font-medium text-slate-300">
                  Model Architecture Specification
                </label>
                <input
                  id="bp-arch-input"
                  type="text"
                  value={editableArchitecture}
                  onChange={(e) => setEditableArchitecture(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="bp-dataset-input" className="block text-xs font-medium text-slate-300">
                  Synthetic Dataset Strategy (Mahalanobis Separation)
                </label>
                <input
                  id="bp-dataset-input"
                  type="text"
                  value={editableDataset}
                  onChange={(e) => setEditableDataset(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="bp-summary-input" className="block text-xs font-medium text-slate-300">
                  Implementation Plan & Markdown Notes
                </label>
                <textarea
                  id="bp-summary-input"
                  rows={3}
                  value={editableSummary}
                  onChange={(e) => setEditableSummary(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <label htmlFor="bp-raw-json" className="block text-xs font-medium text-slate-300">
                Blueprint JSON Payload
              </label>
              <textarea
                id="bp-raw-json"
                rows={9}
                value={rawJsonText}
                onChange={(e) => setRawJsonText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs font-mono text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateSelfHealing}
                onChange={(e) => setSimulateSelfHealing(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                Inject Type II Tensor Dimension Mismatch on Attempt 1 to verify Agent 4 Self-Healing patch loop
              </span>
            </label>

            <button
              type="button"
              onClick={handleSubmitApproval}
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <span>{isSubmitting ? 'Synthesizing & Verifying...' : 'Approve & Generate Repo'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
