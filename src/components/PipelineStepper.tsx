import React from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  PauseCircle,
  Wrench,
} from 'lucide-react';
import { PipelineStage, HealingRecord } from '../utils/pipelineLogic';

interface PipelineStepperProps {
  stage: PipelineStage;
  healingAttempt: number;
  healingHistory: HealingRecord[];
}

interface StageCapsule {
  id: number;
  title: string;
  subtitle: string;
  statusText: string;
  badgeText?: string;
  visualState: 'idle' | 'active' | 'awaiting' | 'healing' | 'verified';
}

export const PipelineStepper: React.FC<PipelineStepperProps> = ({
  stage,
  healingAttempt,
  healingHistory,
}) => {
  const latestBucket =
    healingHistory.length > 0
      ? healingHistory[healingHistory.length - 1].error_bucket.split(':')[0]
      : 'Type II';

  const buildCapsules = (): StageCapsule[] => {
    const s1Verified =
      stage === 'running_agent_2' ||
      stage === 'awaiting_approval' ||
      stage === 'running_agent_3' ||
      stage === 'self_healing' ||
      stage === 'running_agent_5' ||
      stage === 'verified';
    const s1Active = stage === 'running_agent_1';

    const s2Verified =
      stage === 'running_agent_3' ||
      stage === 'self_healing' ||
      stage === 'running_agent_5' ||
      stage === 'verified';
    const s2Awaiting = stage === 'awaiting_approval';
    const s2Active = stage === 'running_agent_2';

    const s3Verified =
      stage === 'self_healing' || stage === 'running_agent_5' || stage === 'verified';
    const s3Active = stage === 'running_agent_3';

    const s4Verified = stage === 'running_agent_5' || stage === 'verified';
    const s4Healing = stage === 'self_healing';

    const s5Verified = stage === 'verified';
    const s5Active = stage === 'running_agent_5';

    return [
      {
        id: 1,
        title: '01. Novelty Auditor',
        subtitle: 'PyMuPDF · Semantic Scholar · GitHub',
        statusText: s1Verified ? 'VERIFIED' : s1Active ? 'RUNNING' : 'PENDING',
        visualState: s1Verified ? 'verified' : s1Active ? 'active' : 'idle',
      },
      {
        id: 2,
        title: '02. Combinatorial Planner',
        subtitle: 'Skill Matching · HITL Interrupt Gate',
        statusText: s2Verified
          ? 'VERIFIED'
          : s2Awaiting
          ? 'AWAITING APPROVAL'
          : s2Active
          ? 'RUNNING'
          : 'PENDING',
        visualState: s2Verified
          ? 'verified'
          : s2Awaiting
          ? 'awaiting'
          : s2Active
          ? 'active'
          : 'idle',
      },
      {
        id: 3,
        title: '03. Code Synthesizer',
        subtitle: 'PEP-8 PyTorch · Mahalanobis Data',
        statusText: s3Verified ? 'VERIFIED' : s3Active ? 'RUNNING' : 'PENDING',
        visualState: s3Verified ? 'verified' : s3Active ? 'active' : 'idle',
      },
      {
        id: 4,
        title: '04. Self-Healing Sandbox',
        subtitle: 'Docker Isolation · Traceback Patch',
        statusText: s4Verified
          ? `VERIFIED (${Math.max(1, healingAttempt)}/5)`
          : s4Healing
          ? `SELF-HEALING (${Math.max(1, healingAttempt)}/5)`
          : 'PENDING',
        badgeText:
          s4Healing || (s4Verified && healingHistory.length > 0)
            ? `${latestBucket} PATCH`
            : undefined,
        visualState: s4Verified ? 'verified' : s4Healing ? 'healing' : 'idle',
      },
      {
        id: 5,
        title: '05. Audit & GitHub Push',
        subtitle: 'Monotonic Loss · Composite Index',
        statusText: s5Verified ? 'VERIFIED' : s5Active ? 'RUNNING' : 'PENDING',
        visualState: s5Verified ? 'verified' : s5Active ? 'active' : 'idle',
      },
    ];
  };

  const capsules = buildCapsules();

  return (
    <section
      aria-label="LangGraph 5-Stage Pipeline Stepper"
      className="border-b border-[#B7D3E3] bg-[#DFEDF5]"
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 divide-y divide-[#B7D3E3] md:grid-cols-5 md:divide-x md:divide-y-0">
        {capsules.map((cap) => {
          const isSpecialBg =
            cap.visualState === 'awaiting' ||
            cap.visualState === 'healing' ||
            cap.visualState === 'active';

          return (
            <div
              key={cap.id}
              className={`flex flex-col justify-between p-4 transition-colors ${
                isSpecialBg ? 'bg-[#F7FBFE]' : 'bg-[#F7FBFE]/80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold tracking-tight text-[#0B2031]">
                    {cap.title}
                  </span>
                  <p className="mt-1 text-[11px] text-[#3F637A]">{cap.subtitle}</p>
                </div>

                <div className="shrink-0">
                  {cap.visualState === 'verified' && (
                    <CheckCircle2 className="h-4 w-4 text-[#0D7A6C]" aria-hidden="true" />
                  )}
                  {cap.visualState === 'active' && (
                    <Loader2 className="h-4 w-4 animate-spin text-[#0284C7]" aria-hidden="true" />
                  )}
                  {cap.visualState === 'awaiting' && (
                    <PauseCircle className="h-4 w-4 text-[#0369A1]" aria-hidden="true" />
                  )}
                  {cap.visualState === 'healing' && (
                    <Wrench className="h-4 w-4 text-[#C2410C]" aria-hidden="true" />
                  )}
                  {cap.visualState === 'idle' && (
                    <Clock className="h-4 w-4 text-[#6E97B0]" aria-hidden="true" />
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#B7D3E3] pt-2.5">
                <span
                  className={`rounded-sm border px-2 py-0.5 font-mono text-xs font-semibold tracking-wider uppercase tabular-nums ${
                    cap.visualState === 'verified'
                      ? 'border-[#0D7A6C]/40 bg-[#0D7A6C]/10 text-[#0D7A6C]'
                      : cap.visualState === 'awaiting'
                      ? 'border-[#0284C7]/50 bg-[#0284C7]/15 text-[#0369A1]'
                      : cap.visualState === 'healing'
                      ? 'border-[#C2410C]/50 bg-[#C2410C]/15 text-[#C2410C]'
                      : cap.visualState === 'active'
                      ? 'border-[#0284C7]/50 bg-[#0284C7]/15 text-[#0284C7]'
                      : 'border-[#B7D3E3] bg-[#D2E6F2] text-[#0B2031]'
                  }`}
                >
                  {cap.statusText}
                </span>

                {cap.badgeText && (
                  <span className="rounded-sm border border-[#C2410C]/50 bg-[#C2410C]/15 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase text-[#C2410C] whitespace-nowrap shrink-0">
                    {cap.badgeText}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
