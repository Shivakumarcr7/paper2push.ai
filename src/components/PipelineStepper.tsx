import React from 'react';
import { ChevronRight, Database } from 'lucide-react';
import { PipelineStage } from '../utils/pipelineLogic';

interface PipelineStepperProps {
  stage: PipelineStage;
  healingAttempt: number;
  onOpenBlackboard: () => void;
}

interface RailStage {
  id: number;
  label: string;
  status: 'verified' | 'paused' | 'active' | 'pending';
}

export const PipelineStepper: React.FC<PipelineStepperProps> = ({
  stage,
  healingAttempt,
  onOpenBlackboard,
}) => {
  const s1Done =
    stage === 'running_agent_2' ||
    stage === 'awaiting_approval' ||
    stage === 'running_agent_3' ||
    stage === 'self_healing' ||
    stage === 'running_agent_5' ||
    stage === 'verified';
  const s1Active = stage === 'running_agent_1';

  const s2Done =
    stage === 'running_agent_3' ||
    stage === 'self_healing' ||
    stage === 'running_agent_5' ||
    stage === 'verified';
  const s2Paused = stage === 'awaiting_approval';
  const s2Active = stage === 'running_agent_2';

  const s3Done = stage === 'self_healing' || stage === 'running_agent_5' || stage === 'verified';
  const s3Active = stage === 'running_agent_3';

  const s4Done = stage === 'running_agent_5' || stage === 'verified';
  const s4Healing = stage === 'self_healing';

  const s5Done = stage === 'verified';
  const s5Active = stage === 'running_agent_5';

  const stages: RailStage[] = [
    {
      id: 1,
      label: '01 Ingest & Audit',
      status: s1Done ? 'verified' : s1Active ? 'active' : 'pending',
    },
    {
      id: 2,
      label: '02 Plan & HITL',
      status: s2Done ? 'verified' : s2Paused ? 'paused' : s2Active ? 'active' : 'pending',
    },
    {
      id: 3,
      label: '03 Synthesize',
      status: s3Done ? 'verified' : s3Active ? 'active' : 'pending',
    },
    {
      id: 4,
      label:
        s4Healing || s4Done
          ? `04 Self-Heal Sandbox (${Math.max(1, healingAttempt)}/5)`
          : '04 Self-Heal Sandbox',
      status: s4Done ? 'verified' : s4Healing ? 'paused' : 'pending',
    },
    {
      id: 5,
      label: '05 Audit & Push',
      status: s5Done ? 'verified' : s5Active ? 'active' : 'pending',
    },
  ];

  const getDotClass = (status: RailStage['status']) => {
    if (status === 'verified') return 'bg-[#2D6A4F]';
    if (status === 'paused') return 'bg-[#A84A28] animate-pulse';
    if (status === 'active') return 'bg-[#191816] animate-pulse';
    return 'bg-[#C6BFAF]';
  };

  return (
    <nav
      aria-label="LangGraph 5-Stage FSM Rail"
      className="p2p-chrome-bar min-h-[52px] px-4 lg:px-6 flex items-center justify-between gap-4 overflow-x-auto"
    >
      <div className="flex items-center gap-1.5 py-2">
        {stages.map((item, idx) => (
          <React.Fragment key={item.id}>
            <div className="inline-flex items-center gap-2 rounded-[5px] border border-[#DCD6C8] bg-[#F7F5EF] px-2.5 py-1 text-xs text-[#191816] whitespace-nowrap shrink-0">
              <span className={`h-2 w-2 rounded-full shrink-0 ${getDotClass(item.status)}`} />
              <span className="font-mono-tech">{item.label}</span>
            </div>
            {idx < stages.length - 1 && (
              <ChevronRight className="h-3.5 w-3.5 text-[#847E73] shrink-0" aria-hidden="true" />
            )}
          </React.Fragment>
        ))}
      </div>

      <button
        type="button"
        onClick={onOpenBlackboard}
        className="inline-flex items-center gap-2 rounded-[5px] border border-[#C6BFAF] bg-[#F7F5EF] px-3 py-1.5 text-xs font-medium text-[#191816] hover:bg-[#FBF9F4] transition-colors whitespace-nowrap shrink-0"
      >
        <Database className="h-3.5 w-3.5 text-[#266674]" aria-hidden="true" />
        <span>ArtifactState</span>
        <span className="font-mono-tech rounded px-1.5 py-0.5 text-[11px] bg-[#E5DFD0] text-[#5C5850]">
          {stage}
        </span>
      </button>
    </nav>
  );
};
