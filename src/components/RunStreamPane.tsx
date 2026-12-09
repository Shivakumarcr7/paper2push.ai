import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Wrench,
  RotateCcw,
} from 'lucide-react';
import {
  ArtifactState,
  ProjectBlueprint,
  computeBlueprintScores,
} from '../utils/pipelineLogic';

interface RunStreamPaneProps {
  promptText: string;
  state: ArtifactState;
  isBusy: boolean;
  isApproving: boolean;
  vivaMode: boolean;
  onApproveAndBuild: (bp: ProjectBlueprint, simulateSelfHealing: boolean) => void;
  onResetRun: () => void;
  onOpenExportTab: () => void;
}

export const RunStreamPane: React.FC<RunStreamPaneProps> = ({
  promptText,
  state,
  isBusy,
  isApproving,
  vivaMode,
  onApproveAndBuild,
  onResetRun,
  onOpenExportTab,
}) => {
  const [papersExpanded, setPapersExpanded] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('bp-1');
  const [editingPlan, setEditingPlan] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editArch, setEditArch] = useState('');
  const [editInputShape, setEditInputShape] = useState('(batch, 32)');
  const [editOutputClasses, setEditOutputClasses] = useState('4 classes');
  const [editStack, setEditStack] = useState('');
  const [simulateSelfHealing, setSimulateSelfHealing] = useState(true);

  const blueprints = state.proposed_blueprints;
  const activePlan = blueprints.find((b) => b.id === selectedPlanId) || blueprints[0];

  useEffect(() => {
    if (activePlan) {
      setEditTitle(activePlan.title);
      setEditArch(activePlan.architecture_summary || activePlan.model_architecture);
      setEditInputShape(activePlan.input_shape || '(batch, 32)');
      setEditOutputClasses(activePlan.output_classes || '4 classes');
      setEditStack(activePlan.tech_stack_combination.join(', '));
    }
  }, [activePlan, selectedPlanId]);

  const handleBuildClick = () => {
    if (!activePlan) return;
    const updated: ProjectBlueprint = {
      ...activePlan,
      title: editTitle.trim() || activePlan.title,
      architecture_summary: editArch.trim() || activePlan.model_architecture,
      model_architecture: editArch.trim() || activePlan.model_architecture,
      input_shape: editInputShape.trim() || '(batch, 32)',
      output_classes: editOutputClasses.trim() || '4 classes',
      tech_stack_combination: editStack
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    onApproveAndBuild(updated, simulateSelfHealing);
  };

  const works = state.novelty_report?.existing_works || [];
  const paperWorks = works.filter((w) => w.source !== 'GitHub');
  const repoWorks = works.filter((w) => w.source === 'GitHub');
  const sourceStatus = state.novelty_report?.source_status;
  const limitedSources = sourceStatus
    ? Object.entries(sourceStatus).filter(([, v]) => v === 'rate_limited' || v === 'unavailable')
    : [];

  const scorecard = state.audit_scorecard;
  const losses = scorecard?.epoch_losses || [];
  const lossRange =
    losses.length >= 2
      ? `${losses[0].loss.toFixed(3)} → ${losses[losses.length - 1].loss.toFixed(3)}`
      : null;

  return (
    <div className="space-y-4">
      <div className="p2p-card p-4 bg-[#FBF9F4]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-mono-tech uppercase tracking-wider text-[#847E73]">
              Your Request
            </span>
            <p className="mt-1 text-xs sm:text-sm text-[#191816] leading-relaxed">
              {promptText || state.raw_documents[0]?.content.slice(0, 180) || 'Custom project run'}
            </p>
          </div>
          <button
            type="button"
            onClick={onResetRun}
            disabled={isBusy || isApproving}
            className="inline-flex items-center gap-1 rounded-[5px] border border-[#C6BFAF] bg-[#F7F5EF] px-2.5 py-1 text-xs font-medium text-[#5C5850] hover:text-[#191816] disabled:opacity-40 shrink-0"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>New Run</span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {state.student_skills.map((skill) => (
            <span
              key={skill}
              className="rounded-[4px] bg-[#E2EEF0] px-2 py-0.5 text-[11px] font-mono-tech text-[#266674]"
            >
              {skill}
            </span>
          ))}
        </div>
      </div>

      {isBusy && !state.novelty_report && (
        <div className="p2p-card p-4 flex items-center gap-3">
          <Loader2 className="h-4 w-4 animate-spin text-[#266674]" aria-hidden="true" />
          <div className="text-xs text-[#191816]">
            <span className="font-semibold">1. Searching prior work</span>
            <span className="text-[#5C5850]">
              {' '}
              — querying arXiv, Semantic Scholar, and GitHub repositories...
            </span>
          </div>
        </div>
      )}

      {state.novelty_report && (
        <div className="p2p-card p-4 space-y-3">
          <button
            type="button"
            onClick={() => setPapersExpanded(!papersExpanded)}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <div>
              <div className="text-xs font-semibold text-[#191816]">
                1. Found {paperWorks.length} real paper{paperWorks.length === 1 ? '' : 's'} &amp;{' '}
                {repoWorks.length} GitHub repo{repoWorks.length === 1 ? '' : 's'}
              </div>
              <p className="mt-0.5 text-[11px] text-[#5C5850]">
                {state.novelty_report.domain}
                {vivaMode ? ` · Overlap ${state.novelty_report.overlap_percentage}%` : ''}
              </p>
            </div>
            {papersExpanded ? (
              <ChevronUp className="h-4 w-4 text-[#5C5850]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#5C5850]" aria-hidden="true" />
            )}
          </button>

          {limitedSources.length > 0 && (
            <div className="rounded-[4px] border border-[#A84A28]/30 bg-[#F6E6DE] px-2.5 py-1.5 text-[11px] text-[#A84A28] flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Live API status:{' '}
                {limitedSources.map(([name, status]) => `${name} (${status})`).join(', ')}
              </span>
            </div>
          )}

          {vivaMode && (
            <div className="p2p-code-well p-2.5 text-[11px] font-mono-tech">
              Objective: {state.novelty_report.mathematical_formulation}
            </div>
          )}

          {papersExpanded && (
            <div className="space-y-2 border-t border-[#DCD6C8] pt-3">
              {works.length === 0 ? (
                <p className="text-xs text-[#5C5850]">
                  No public papers or repositories matched this query. Try broadening your prompt keywords.
                </p>
              ) : (
                works.map((work, idx) => (
                  <div
                    key={idx}
                    className="rounded-[5px] border border-[#DCD6C8] bg-[#FBF9F4] p-2.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <a
                        href={work.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-[#191816] hover:text-[#266674] hover:underline inline-flex items-center gap-1"
                      >
                        <span>{work.title}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-[#5C5850]" aria-hidden="true" />
                      </a>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-mono-tech ${
                          work.source === 'GitHub'
                            ? 'bg-[#E5DFD0] text-[#191816]'
                            : 'bg-[#E2EEF0] text-[#266674]'
                        }`}
                      >
                        {work.source}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono-tech text-[#847E73]">
                      {work.year_or_stars}
                      {work.authors ? ` · ${work.authors}` : ''}
                      {vivaMode && work.overlap_score !== undefined
                        ? ` · ${work.overlap_score}% overlap`
                        : ''}
                    </div>
                    <p className="mt-1 text-[11px] text-[#5C5850] leading-relaxed">
                      {work.solved_aspects}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {blueprints.length > 0 && (
        <div className="p2p-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#191816]">
                2. Choose a build plan
              </div>
              <p className="text-[11px] text-[#5C5850]">
                Pick a runnable PyTorch architecture, tweak any detail, and click Build &amp; Test.
              </p>
            </div>
            {state.stage === 'awaiting_approval' && (
              <span className="rounded bg-[#F6E6DE] px-2 py-0.5 text-[11px] font-mono-tech text-[#A84A28]">
                Awaiting Choice
              </span>
            )}
          </div>

          <div className="space-y-2">
            {blueprints.map((bp) => {
              const isSelected = bp.id === selectedPlanId;
              const scores = computeBlueprintScores(
                bp,
                state.student_skills,
                state.novelty_report?.overlap_percentage || 40
              );
              const matchedCount = bp.tech_stack_combination.filter((t) =>
                state.student_skills.some((s) => s.toLowerCase() === t.toLowerCase())
              ).length;

              return (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => setSelectedPlanId(bp.id)}
                  className={`w-full rounded-[5px] border p-3 text-left transition-colors ${
                    isSelected
                      ? 'border-[#191816] bg-[#FBF9F4] ring-1 ring-[#191816]'
                      : 'border-[#DCD6C8] bg-[#EFECE4]/50 hover:bg-[#FBF9F4]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-[#191816] leading-snug">
                      {bp.title}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-[#E3EFE8] px-1.5 py-0.5 text-[10px] font-medium text-[#2D6A4F] shrink-0">
                        <Check className="h-3 w-3" /> Selected
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-[#5C5850] leading-relaxed">
                    {bp.architecture_summary || bp.model_architecture}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono-tech">
                    <span className="rounded bg-[#E2EEF0] px-1.5 py-0.5 text-[#266674]">
                      {matchedCount}/{Math.max(1, bp.tech_stack_combination.length)} skills matched
                    </span>
                    <span className="text-[#847E73]">{bp.input_shape || '(batch, 32)'}</span>
                    {vivaMode && (
                      <span className="text-[#5C5850]">
                        · Novelty {scores.noveltyScore}% / Stack {scores.stackFitScore}%
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[#DCD6C8] pt-3 space-y-3">
            <button
              type="button"
              onClick={() => setEditingPlan(!editingPlan)}
              className="text-xs font-medium text-[#266674] hover:underline"
            >
              {editingPlan ? 'Hide plan customization' : 'Tweak plan details in plain English'}
            </button>

            {editingPlan && (
              <div className="space-y-2.5 rounded-[5px] border border-[#DCD6C8] bg-[#FBF9F4] p-3">
                <div>
                  <label htmlFor="stream-plan-title" className="block text-[11px] font-medium text-[#191816]">
                    Project Title
                  </label>
                  <input
                    id="stream-plan-title"
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1 w-full rounded-[4px] border border-[#C6BFAF] bg-[#F7F5EF] px-2.5 py-1.5 text-xs text-[#191816] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="stream-plan-arch" className="block text-[11px] font-medium text-[#191816]">
                    Architecture Notes
                  </label>
                  <input
                    id="stream-plan-arch"
                    type="text"
                    value={editArch}
                    onChange={(e) => setEditArch(e.target.value)}
                    className="mt-1 w-full rounded-[4px] border border-[#C6BFAF] bg-[#F7F5EF] px-2.5 py-1.5 text-xs text-[#191816] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="stream-input-shape" className="block text-[11px] font-medium text-[#191816]">
                      Input Shape
                    </label>
                    <input
                      id="stream-input-shape"
                      type="text"
                      value={editInputShape}
                      onChange={(e) => setEditInputShape(e.target.value)}
                      className="mt-1 w-full rounded-[4px] border border-[#C6BFAF] bg-[#F7F5EF] px-2.5 py-1.5 text-xs font-mono-tech text-[#191816] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="stream-output-classes" className="block text-[11px] font-medium text-[#191816]">
                      Output Classes
                    </label>
                    <input
                      id="stream-output-classes"
                      type="text"
                      value={editOutputClasses}
                      onChange={(e) => setEditOutputClasses(e.target.value)}
                      className="mt-1 w-full rounded-[4px] border border-[#C6BFAF] bg-[#F7F5EF] px-2.5 py-1.5 text-xs font-mono-tech text-[#191816] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="stream-plan-stack" className="block text-[11px] font-medium text-[#191816]">
                    Tools &amp; Libraries
                  </label>
                  <input
                    id="stream-plan-stack"
                    type="text"
                    value={editStack}
                    onChange={(e) => setEditStack(e.target.value)}
                    className="mt-1 w-full rounded-[4px] border border-[#C6BFAF] bg-[#F7F5EF] px-2.5 py-1.5 text-xs font-mono-tech text-[#191816] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 text-[11px] text-[#5C5850] cursor-pointer">
              <input
                type="checkbox"
                checked={simulateSelfHealing}
                onChange={(e) => setSimulateSelfHealing(e.target.checked)}
                className="rounded border-[#C6BFAF] accent-[#191816]"
              />
              <span>Verify self-healing auto-patch by testing a shape mismatch on Attempt 1</span>
            </label>

            <button
              type="button"
              onClick={handleBuildClick}
              disabled={isApproving}
              className="flex w-full items-center justify-center gap-2 rounded-[5px] bg-[#191816] px-4 py-2 text-xs font-semibold text-[#F7F5EF] hover:opacity-90 disabled:opacity-50"
            >
              {isApproving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isApproving ? 'Generating & Testing Code...' : 'Build & Test'}</span>
            </button>
          </div>
        </div>
      )}

      {(isApproving || state.healing_attempt > 0 || state.stage === 'verified' || state.stage === 'failed') && (
        <div className="p2p-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#191816]">
              3. Testing &amp; auto-fixing code
            </span>
            {state.sandbox_passed ? (
              <span className="inline-flex items-center gap-1 rounded bg-[#E3EFE8] px-2 py-0.5 text-[11px] font-mono-tech text-[#2D6A4F]">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Passed
              </span>
            ) : isApproving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#266674]" aria-hidden="true" />
            ) : (
              <span className="rounded bg-[#F6E6DE] px-2 py-0.5 text-[11px] font-mono-tech text-[#A84A28]">
                Failed
              </span>
            )}
          </div>

          {state.healing_history.map((item) => (
            <div
              key={item.attempt}
              className="rounded-[5px] border border-[#DCD6C8] bg-[#FBF9F4] p-2.5 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-medium text-[#A84A28]">
                  <Wrench className="h-3 w-3" aria-hidden="true" />
                  <span>
                    Attempt {item.attempt} failed — auto-patching {item.patched_file}
                  </span>
                </span>
                {vivaMode && (
                  <span className="rounded bg-[#F6E6DE] px-1.5 py-0.5 text-[10px] font-mono-tech text-[#A84A28]">
                    {item.error_bucket}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#5C5850]">{item.patch_explanation}</p>
            </div>
          ))}

          {state.sandbox_passed && scorecard && (
            <div className="rounded-[5px] border border-[#2D6A4F]/30 bg-[#E3EFE8] px-3 py-2 text-xs text-[#2D6A4F]">
              Attempt {Math.max(1, state.healing_attempt)} passed
              {scorecard.execution_time_sec ? ` in ${scorecard.execution_time_sec}s` : ''}
              {lossRange ? ` — training loss dropped ${lossRange}` : ''}.
            </div>
          )}
        </div>
      )}

      {scorecard && (
        <div className="p2p-card p-4 bg-[#FBF9F4] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#191816]">
              4. Ready to export
            </span>
            <span className="font-mono-tech text-xs font-semibold text-[#2D6A4F]">
              {scorecard.trainable_parameters.toLocaleString()} params
            </span>
          </div>
          <p className="text-[11px] text-[#5C5850]">
            Generated {Object.keys(state.generated_files).length} verified repository files with CI workflow and README.
          </p>
          <button
            type="button"
            onClick={onOpenExportTab}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#266674] hover:underline"
          >
            <span>Open Export &amp; Download Options</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
