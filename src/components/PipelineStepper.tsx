import React from 'react';
import { CheckCircle2, Clock, Loader2, PauseCircle, Wrench } from 'lucide-react';
import { PipelineStage } from '../utils/pipelineLogic';

interface PipelineStepperProps {
  stage: PipelineStage;
  healingAttempt: number;
}

interface StageItem {
  id: number;
  label: string;
  agentTitle: string;
  statusText: string;
  stateType: 'pending' | 'running' | 'awaiting' | 'healing' | 'verified';
}

export const PipelineStepper: React.FC<PipelineStepperProps> = ({ stage, healingAttempt }) => {
  const getStageItems = (): StageItem[] => {
    const s1Done =
      stage === 'running_agent_2' ||
      stage === 'awaiting_approval' ||
      stage === 'running_agent_3' ||
      stage === 'self_healing' ||
      stage === 'running_agent_5' ||
      stage === 'verified';
    const s1Running = stage === 'running_agent_1';

    const s2Done =
      stage === 'running_agent_3' ||
      stage === 'self_healing' ||
      stage === 'running_agent_5' ||
      stage === 'verified';
    const s2Awaiting = stage === 'awaiting_approval';
    const s2Running = stage === 'running_agent_2';

    const s3Done = stage === 'self_healing' || stage === 'running_agent_5' || stage === 'verified';
    const s3Running = stage === 'running_agent_3';

    const s4Done = stage === 'running_agent_5' || stage === 'verified';
    const s4Healing = stage === 'self_healing';

    const s5Done = stage === 'verified';
    const s5Running = stage === 'running_agent_5';

    return [
      {
        id: 1,
        label: '01. Ingestion & Novelty Audit',
        agentTitle: 'PyMuPDF · Semantic Scholar · GitHub API',
        statusText: s1Done ? 'Verified' : s1Running ? 'Running' : 'Pending',
        stateType: s1Done ? 'verified' : s1Running ? 'running' : 'pending',
      },
      {
        id: 2,
        label: '02. Combinatorial Tech Planner',
        agentTitle: 'Capability Matching · HITL Interrupt Gate',
        statusText: s2Done
          ? 'Verified'
          : s2Awaiting
          ? 'Awaiting Approval'
          : s2Running
          ? 'Running'
          : 'Pending',
        stateType: s2Done
          ? 'verified'
          : s2Awaiting
          ? 'awaiting'
          : s2Running
          ? 'running'
          : 'pending',
      },
      {
        id: 3,
        label: '03. Code & Synthetic Data',
        agentTitle: 'PyTorch Repository · Mahalanobis Clusters',
        statusText: s3Done ? 'Verified' : s3Running ? 'Running' : 'Pending',
        stateType: s3Done ? 'verified' : s3Running ? 'running' : 'pending',
      },
      {
        id: 4,
        label: '04. Self-Healing Sandbox',
        agentTitle: 'Docker Isolation · 4-Bucket Traceback Patch',
        statusText: s4Done
          ? `Verified (Attempt ${Math.max(1, healingAttempt)}/5)`
          : s4Healing
          ? `Self-Healing (Attempt ${Math.max(1, healingAttempt)}/5)`
          : 'Pending',
        stateType: s4Done ? 'verified' : s4Healing ? 'healing' : 'pending',
      },
      {
        id: 5,
        label: '05. Validity Auditor & Publisher',
        agentTitle: 'Monotonic Loss · Composite Index · GitHub Push',
        statusText: s5Done ? 'Verified' : s5Running ? 'Running' : 'Pending',
        stateType: s5Done ? 'verified' : s5Running ? 'running' : 'pending',
      },
    ];
  };

  const items = getStageItems();

  return (
    <section
      aria-label="LangGraph 5-Stage Pipeline Stepper"
      className="border-b border-slate-800 bg-slate-900/70 px-6 py-4"
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
        {items.map((item) => {
          const isActive =
            item.stateType === 'running' ||
            item.stateType === 'awaiting' ||
            item.stateType === 'healing';
          const isDone = item.stateType === 'verified';

          return (
            <div
              key={item.id}
              className={`flex flex-col justify-between rounded-lg border p-3.5 transition-colors ${
                item.stateType === 'awaiting'
                  ? 'border-amber-500/60 bg-amber-950/20'
                  : item.stateType === 'healing'
                  ? 'border-indigo-500/60 bg-indigo-950/25'
                  : isDone
                  ? 'border-emerald-500/40 bg-slate-900'
                  : isActive
                  ? 'border-indigo-500 bg-slate-900'
                  : 'border-slate-800 bg-slate-950/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100">{item.label}</span>
                {item.stateType === 'verified' && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                )}
                {item.stateType === 'running' && (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-400" aria-hidden="true" />
                )}
                {item.stateType === 'awaiting' && (
                  <PauseCircle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                )}
                {item.stateType === 'healing' && (
                  <Wrench className="h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
                )}
                {item.stateType === 'pending' && (
                  <Clock className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                )}
              </div>

              <p className="mt-1.5 text-xs text-slate-400">{item.agentTitle}</p>

              <div className="mt-2.5 flex items-center justify-between border-t border-slate-800/80 pt-2 text-xs font-mono tabular-nums">
                <span className="text-slate-500">Status</span>
                <span
                  className={
                    item.stateType === 'verified'
                      ? 'text-emerald-400 font-medium'
                      : item.stateType === 'awaiting'
                      ? 'text-amber-300 font-medium'
                      : item.stateType === 'healing' || item.stateType === 'running'
                      ? 'text-indigo-300 font-medium'
                      : 'text-slate-500'
                  }
                >
                  {item.statusText}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
