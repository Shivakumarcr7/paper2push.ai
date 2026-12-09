import React, { useState } from 'react';
import { Paperclip, ArrowUp, X, FileText, Plus, Loader2 } from 'lucide-react';
import { UploadedDoc } from '../utils/pipelineLogic';

const SKILL_CHIPS = [
  'Python',
  'PyTorch',
  'FastAPI',
  'OpenCV',
  'YOLO',
  'Transformers',
  'Scikit-Learn',
  'ONNX',
  'Docker',
];

const STARTER_EXAMPLES = [
  {
    label: 'Image defect classifier',
    prompt:
      'Build a lightweight PyTorch CNN image defect classifier with a FastAPI inference endpoint and 3-epoch CPU smoke test.',
    skills: ['Python', 'PyTorch', 'OpenCV', 'FastAPI'],
  },
  {
    label: 'arXiv ResNet reproduction',
    prompt:
      'Implement a compact PyTorch residual classifier inspired by https://arxiv.org/abs/1512.03385 with deterministic synthetic validation.',
    skills: ['Python', 'PyTorch', 'Scikit-Learn'],
  },
  {
    label: 'Sensor anomaly detector',
    prompt:
      'Create a 1D ConvNet classifier in PyTorch for industrial sensor vibration windows that runs fast on CPU.',
    skills: ['Python', 'PyTorch', 'FastAPI', 'Docker'],
  },
];

interface PromptComposerProps {
  promptText: string;
  setPromptText: (val: string) => void;
  selectedSkills: string[];
  onToggleSkill: (skill: string) => void;
  onSetSkills: (skills: string[]) => void;
  documents: UploadedDoc[];
  onAddDocuments: (docs: UploadedDoc[]) => void;
  onRemoveDocument: (index: number) => void;
  onStartPipeline: () => void;
  isBusy: boolean;
  validationError: string | null;
}

export const PromptComposer: React.FC<PromptComposerProps> = ({
  promptText,
  setPromptText,
  selectedSkills,
  onToggleSkill,
  onSetSkills,
  documents,
  onAddDocuments,
  onRemoveDocument,
  onStartPipeline,
  isBusy,
  validationError,
}) => {
  const [customSkill, setCustomSkill] = useState('');
  const [isParsingFiles, setIsParsingFiles] = useState(false);

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setIsParsingFiles(true);

    try {
      const uploaded: UploadedDoc[] = [];
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        if (file.name.toLowerCase().endsWith('.pdf')) {
          const buf = await file.arrayBuffer();
          const resp = await fetch('/api/upload-parse', {
            method: 'POST',
            headers: { 'x-filename': file.name },
            body: buf,
          });
          if (resp.ok) {
            const parsed = (await resp.json()) as UploadedDoc;
            uploaded.push(parsed);
          } else {
            uploaded.push({ name: file.name, content: await file.text() });
          }
        } else {
          const text = await file.text();
          uploaded.push({ name: file.name, content: text.slice(0, 18000) });
        }
      }
      onAddDocuments(uploaded);
    } finally {
      setIsParsingFiles(false);
      e.target.value = '';
    }
  };

  const handleAddCustomSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customSkill.trim();
    if (cleaned && !selectedSkills.includes(cleaned)) {
      onSetSkills([...selectedSkills, cleaned]);
      setCustomSkill('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isBusy) {
      e.preventDefault();
      onStartPipeline();
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center justify-center py-10 sm:py-16">
      <div className="text-center space-y-2.5">
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-[#191816] text-balance">
          Turn a rough ML idea or paper into a tested repository
        </h1>
        <p className="text-sm text-[#5C5850] max-w-xl mx-auto leading-relaxed">
          Describe your project, paste an arXiv link, or attach a PDF. Paper2Push searches real prior work, proposes runnable plans, and verifies PyTorch code on CPU.
        </p>
      </div>

      <div className="p2p-card mt-7 w-full bg-[#FBF9F4] p-4 shadow-sm">
        <label htmlFor="main-prompt-composer" className="sr-only">
          Describe your ML idea, paste an arXiv link, or drop a research PDF
        </label>
        <textarea
          id="main-prompt-composer"
          rows={4}
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe your ML idea, paste an arXiv link, or attach a research PDF..."
          className="w-full resize-none bg-transparent text-sm text-[#191816] placeholder-[#847E73] focus:outline-none leading-relaxed"
        />

        {documents.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2 border-t border-[#DCD6C8] pt-3">
            {documents.map((doc, idx) => (
              <span
                key={`${doc.name}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#C6BFAF] bg-[#EFECE4] px-2.5 py-1 text-xs text-[#191816]"
              >
                <FileText className="h-3.5 w-3.5 text-[#266674]" aria-hidden="true" />
                <span className="font-mono-tech max-w-[200px] truncate">{doc.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveDocument(idx)}
                  aria-label={`Remove ${doc.name}`}
                  className="text-[#847E73] hover:text-[#A84A28]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCD6C8] pt-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="composer-file-upload"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border border-[#C6BFAF] bg-[#F7F5EF] px-3 py-1.5 text-xs font-medium text-[#191816] hover:bg-[#E5DFD0] transition-colors"
            >
              {isParsingFiles ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#266674]" aria-hidden="true" />
              ) : (
                <Paperclip className="h-3.5 w-3.5 text-[#266674]" aria-hidden="true" />
              )}
              <span>{isParsingFiles ? 'Reading file...' : 'Attach PDF / Note'}</span>
              <input
                id="composer-file-upload"
                type="file"
                multiple
                accept=".pdf,.txt,.md"
                onChange={handleFileAttach}
                className="sr-only"
              />
            </label>
            <span className="hidden sm:inline text-[11px] text-[#847E73] font-mono-tech">
              Ctrl + Enter to run
            </span>
          </div>

          <button
            type="button"
            onClick={onStartPipeline}
            disabled={isBusy || isParsingFiles}
            className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#191816] px-4 py-2 text-xs font-semibold text-[#F7F5EF] hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {isBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isBusy ? 'Searching Prior Work...' : 'Analyze & Plan'}</span>
          </button>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="mt-3 w-full rounded-[5px] border border-[#A84A28]/40 bg-[#F6E6DE] px-3.5 py-2.5 text-xs text-[#A84A28]"
        >
          {validationError}
        </div>
      )}

      <div className="mt-5 w-full space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#5C5850]">
            Optional stack preferences (auto-detected from prompt too)
          </span>
          <form onSubmit={handleAddCustomSkill} className="flex items-center gap-1.5">
            <input
              type="text"
              value={customSkill}
              onChange={(e) => setCustomSkill(e.target.value)}
              placeholder="Add skill..."
              aria-label="Add custom skill"
              className="w-28 rounded-[5px] border border-[#C6BFAF] bg-[#FBF9F4] px-2.5 py-1 text-xs text-[#191816] focus:border-[#191816] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Add skill"
              className="rounded-[5px] border border-[#C6BFAF] bg-[#E5DFD0] p-1 text-[#191816] hover:bg-[#DCD6C8]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SKILL_CHIPS.map((skill) => {
            const active = selectedSkills.includes(skill);
            return (
              <button
                key={skill}
                type="button"
                onClick={() => onToggleSkill(skill)}
                aria-pressed={active}
                className={`rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#E2EEF0] text-[#266674] border border-[#266674]/40 font-semibold'
                    : 'border border-[#C6BFAF] bg-[#F7F5EF] text-[#5C5850] hover:text-[#191816]'
                }`}
              >
                {skill}
              </button>
            );
          })}
          {selectedSkills
            .filter((s) => !SKILL_CHIPS.includes(s))
            .map((custom) => (
              <button
                key={custom}
                type="button"
                onClick={() => onToggleSkill(custom)}
                aria-pressed={true}
                className="rounded-[5px] bg-[#E2EEF0] text-[#266674] border border-[#266674]/40 px-2.5 py-1 text-xs font-semibold"
              >
                {custom}
              </button>
            ))}
        </div>
      </div>

      <div className="mt-7 w-full border-t border-[#DCD6C8] pt-5">
        <span className="text-xs font-medium text-[#5C5850]">Or try an example</span>
        <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {STARTER_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setPromptText(ex.prompt);
                onSetSkills(ex.skills);
              }}
              className="p2p-card p-3.5 text-left hover:bg-[#FBF9F4] hover:border-[#191816] transition-colors"
            >
              <div className="text-xs font-semibold text-[#191816]">{ex.label}</div>
              <p className="mt-1 text-[11px] text-[#5C5850] line-clamp-2 leading-relaxed">
                {ex.prompt}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
