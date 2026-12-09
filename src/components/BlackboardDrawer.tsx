import React, { useState } from 'react';
import { X, Copy, Check, Database } from 'lucide-react';
import { ArtifactState } from '../utils/pipelineLogic';

interface BlackboardDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  state: ArtifactState;
}

export const BlackboardDrawer: React.FC<BlackboardDrawerProps> = ({
  isOpen,
  onClose,
  state,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const redactedState = {
    ...state,
    dropbox_token: state.dropbox_token ? '***redacted***' : undefined,
    github_token: state.github_token ? '***redacted***' : undefined,
    generated_files: Object.fromEntries(
      Object.entries(state.generated_files).map(([k, v]) => [k, `${v.length} chars`])
    ),
  };

  const formattedJson = JSON.stringify(redactedState, null, 2);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(formattedJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#191816]/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="blackboard-drawer-title"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-xl flex-col border-l border-[#C6BFAF] bg-[#F7F5EF] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p2p-chrome-bar flex items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-[#266674]" aria-hidden="true" />
            <div>
              <h2 id="blackboard-drawer-title" className="font-editorial text-lg font-medium text-[#191816]">
                ArtifactState Blackboard Inspector
              </h2>
              <p className="text-[11px] font-mono-tech text-[#5C5850]">
                Live LangGraph FSM State · run_id={state.run_id}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Blackboard drawer"
            className="rounded p-1.5 text-[#5C5850] hover:bg-[#DCD6C8] hover:text-[#191816]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 border-b border-[#DCD6C8] bg-[#EFECE4] px-5 py-3 text-xs">
          <div className="rounded-[5px] border border-[#C6BFAF] bg-[#F7F5EF] px-3 py-2">
            <span className="text-[11px] text-[#5C5850] block">FSM Stage</span>
            <span className="font-mono-tech font-semibold text-[#191816]">{state.stage}</span>
          </div>
          <div className="rounded-[5px] border border-[#C6BFAF] bg-[#F7F5EF] px-3 py-2">
            <span className="text-[11px] text-[#5C5850] block">Heal Attempts</span>
            <span className="font-mono-tech font-semibold text-[#191816] tabular-nums">
              {state.healing_attempt}/5
            </span>
          </div>
          <div className="rounded-[5px] border border-[#C6BFAF] bg-[#F7F5EF] px-3 py-2">
            <span className="text-[11px] text-[#5C5850] block">Sandbox Gate</span>
            <span
              className={`font-mono-tech font-semibold ${
                state.sandbox_passed ? 'text-[#2D6A4F]' : 'text-[#5C5850]'
              }`}
            >
              {state.sandbox_passed ? 'PASS (Exit 0)' : 'Pending'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <span className="text-xs font-medium text-[#5C5850]">
            Serialized Blackboard Snapshot (tokens redacted)
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#C6BFAF] bg-[#FBF9F4] px-2.5 py-1 text-xs font-medium text-[#191816] hover:bg-[#E5DFD0]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#2D6A4F]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy JSON'}</span>
          </button>
        </div>

        <div className="flex-1 overflow-hidden px-5 pb-5">
          <pre className="p2p-code-well h-full overflow-auto p-4 text-xs font-mono-tech leading-relaxed">
            {formattedJson}
          </pre>
        </div>
      </aside>
    </div>
  );
};
