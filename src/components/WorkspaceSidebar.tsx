import React, { useState } from 'react';
import {
  FolderSync,
  Upload,
  FileText,
  Trash2,
  Plus,
  Play,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { UploadedDoc } from '../utils/pipelineLogic';

const AVAILABLE_SKILLS = [
  'Python',
  'PyTorch',
  'OpenCV',
  'YOLO',
  'FastAPI',
  'Transformers',
  'ESP32',
  'Docker',
  'ONNX',
  'CUDA',
  'Scikit-Learn',
  'gRPC',
];

interface WorkspaceSidebarProps {
  dropboxPath: string;
  setDropboxPath: (val: string) => void;
  dropboxToken: string;
  setDropboxToken: (val: string) => void;
  githubToken: string;
  setGithubToken: (val: string) => void;
  selectedSkills: string[];
  matchedSkills?: string[];
  onToggleSkill: (skill: string) => void;
  onAddCustomSkill: (skill: string) => void;
  documents: UploadedDoc[];
  onAddDocuments: (docs: UploadedDoc[]) => void;
  onRemoveDocument: (index: number) => void;
  onStartPipeline: () => void;
  isBusy: boolean;
  validationError: string | null;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  dropboxPath,
  setDropboxPath,
  dropboxToken,
  setDropboxToken,
  githubToken,
  setGithubToken,
  selectedSkills,
  matchedSkills = [],
  onToggleSkill,
  onAddCustomSkill,
  documents,
  onAddDocuments,
  onRemoveDocument,
  onStartPipeline,
  isBusy,
  validationError,
}) => {
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [showDropboxDrawer, setShowDropboxDrawer] = useState(true);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const uploaded: UploadedDoc[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const text = await file.text();
      uploaded.push({
        name: file.name,
        content: text.slice(0, 15000),
      });
    }
    onAddDocuments(uploaded);
    e.target.value = '';
  };

  const handleAddCustomSkillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customSkillInput.trim();
    if (cleaned) {
      onAddCustomSkill(cleaned);
      setCustomSkillInput('');
    }
  };

  const handleAddInlineNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    onAddDocuments([
      {
        name: noteTitle.trim() || `idea_note_${documents.length + 1}.md`,
        content: noteContent.trim(),
      },
    ]);
    setNoteTitle('');
    setNoteContent('');
    setShowNoteForm(false);
  };

  return (
    <aside
      aria-label="Workspace Ingestion & Skill Combinator"
      className="flex flex-col gap-5 border-b border-[#B7D3E3] bg-[#DFEDF5] p-6 lg:w-[390px] lg:shrink-0 lg:border-b-0 lg:border-r"
    >
      <div>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-[#0B2031]">
              01. Dropbox Workspace Ingestion
            </h2>
            <p className="mt-0.5 text-xs text-[#3F637A]">
              Sync reference PDFs or upload directly below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowDropboxDrawer(!showDropboxDrawer)}
            aria-expanded={showDropboxDrawer}
            className="editorial-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider uppercase whitespace-nowrap shrink-0"
          >
            <FolderSync className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
            <span>Dropbox</span>
            {showDropboxDrawer ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {showDropboxDrawer && (
          <div className="editorial-card mt-3.5 space-y-3 p-3.5">
            <div>
              <label
                htmlFor="dropbox-folder-input"
                className="block font-mono text-[11px] font-semibold tracking-wider uppercase text-[#3F637A]"
              >
                Dropbox Folder Path
              </label>
              <div className="mt-1 flex items-center rounded-sm border border-[#B7D3E3] bg-[#EDF5F9] px-3 py-2">
                <FolderSync className="mr-2 h-3.5 w-3.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
                <input
                  id="dropbox-folder-input"
                  type="text"
                  value={dropboxPath}
                  onChange={(e) => setDropboxPath(e.target.value)}
                  placeholder="/Capstone_2026_Dump"
                  className="w-full bg-transparent font-mono text-xs text-[#0B2031] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="dropbox-token-input"
                  className="block font-mono text-[11px] font-semibold tracking-wider uppercase text-[#3F637A]"
                >
                  Dropbox Token
                </label>
                <input
                  id="dropbox-token-input"
                  type="password"
                  value={dropboxToken}
                  onChange={(e) => setDropboxToken(e.target.value)}
                  placeholder="sl.B9x..."
                  className="mt-1 w-full rounded-sm border border-[#B7D3E3] bg-[#EDF5F9] px-2.5 py-1.5 font-mono text-xs text-[#0B2031] focus:border-[#0284C7] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="github-pat-input"
                  className="block font-mono text-[11px] font-semibold tracking-wider uppercase text-[#3F637A]"
                >
                  GitHub PAT
                </label>
                <input
                  id="github-pat-input"
                  type="password"
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder="ghp_..."
                  className="mt-1 w-full rounded-sm border border-[#B7D3E3] bg-[#EDF5F9] px-2.5 py-1.5 font-mono text-xs text-[#0B2031] focus:border-[#0284C7] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-[#B7D3E3] pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0B2031]">
            02. Reference PDFs &amp; Notes
          </h3>
          <button
            type="button"
            onClick={() => setShowNoteForm(!showNoteForm)}
            className="font-mono text-xs font-semibold text-[#0284C7] hover:underline whitespace-nowrap shrink-0"
          >
            {showNoteForm ? 'Close Editor' : '+ Add Rough Note'}
          </button>
        </div>

        <label
          htmlFor="reference-file-upload"
          className="mt-2.5 flex cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed border-[#6E97B0] bg-[#F7FBFE] px-4 py-4 text-center transition-colors hover:border-[#0284C7] hover:bg-[#EDF5F9]"
        >
          <Upload className="h-5 w-5 text-[#0284C7]" aria-hidden="true" />
          <span className="mt-1.5 text-xs font-semibold text-[#0B2031]">
            Upload Reference PDFs, .txt, or .md Notes
          </span>
          <span className="mt-0.5 text-[11px] text-[#3F637A]">
            PyMuPDF text extraction + mathematical baseline parser
          </span>
          <input
            id="reference-file-upload"
            type="file"
            multiple
            accept=".pdf,.txt,.md"
            onChange={handleFileUpload}
            className="sr-only"
          />
        </label>

        {showNoteForm && (
          <form
            onSubmit={handleAddInlineNote}
            className="editorial-card mt-3 space-y-2.5 p-3"
          >
            <label htmlFor="note-title-input" className="block text-xs font-medium text-[#0B2031]">
              Note Filename
            </label>
            <input
              id="note-title-input"
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="rough_capstone_idea.md"
              className="w-full rounded-sm border border-[#B7D3E3] bg-[#EDF5F9] px-2.5 py-1.5 font-mono text-xs text-[#0B2031]"
            />
            <label htmlFor="note-content-input" className="block text-xs font-medium text-[#0B2031]">
              Research Problem or Idea Notes
            </label>
            <textarea
              id="note-content-input"
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Describe baseline method, target dataset, or problem statement..."
              className="w-full rounded-sm border border-[#B7D3E3] bg-[#EDF5F9] p-2 text-xs text-[#0B2031]"
            />
            <button
              type="submit"
              className="editorial-btn-primary w-full px-3 py-1.5 text-xs font-semibold"
            >
              Save Note to Workspace
            </button>
          </form>
        )}

        <div className="mt-3 space-y-2">
          {documents.map((doc, idx) => (
            <div
              key={`${doc.name}-${idx}`}
              className="editorial-card flex items-center justify-between px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <FileText className="h-3.5 w-3.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
                <span className="truncate font-mono font-medium text-[#0B2031]">{doc.name}</span>
                <span className="shrink-0 font-mono text-[#3F637A] tabular-nums">
                  · {doc.content.length} chars
                </span>
              </div>
              <button
                type="button"
                onClick={() => onRemoveDocument(idx)}
                aria-label={`Remove ${doc.name}`}
                className="ml-2 text-[#3F637A] hover:text-[#BE123C]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-[#B7D3E3] pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0B2031]">
            03. Combinatorial Skill Stack
          </h3>
          <span className="editorial-pill px-2 py-0.5 tabular-nums">
            {selectedSkills.length} ACTIVE
          </span>
        </div>
        <p className="mt-1 text-xs text-[#3F637A]">
          Cerulean Ocean tags mark skills matched by Agent 2&apos;s combinatorial planner.
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Skill Tag Selector">
          {AVAILABLE_SKILLS.map((skill) => {
            const active = selectedSkills.includes(skill);
            const isMatchedByAgent2 = matchedSkills.some(
              (m) => m.toLowerCase() === skill.toLowerCase()
            );

            return (
              <button
                key={skill}
                type="button"
                onClick={() => onToggleSkill(skill)}
                aria-pressed={active}
                className={`rounded-sm border px-2.5 py-1 font-mono text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isMatchedByAgent2 && active
                    ? 'border-[#0284C7] bg-[#0284C7] text-[#F7FBFE]'
                    : active
                    ? 'border-[#0284C7] bg-[#0284C7]/15 text-[#0369A1]'
                    : 'border-[#B7D3E3] bg-[#F7FBFE] text-[#3F637A] hover:border-[#6E97B0] hover:text-[#0B2031]'
                }`}
              >
                [{skill}]
              </button>
            );
          })}
          {selectedSkills
            .filter((s) => !AVAILABLE_SKILLS.includes(s))
            .map((custom) => (
              <button
                key={custom}
                type="button"
                onClick={() => onToggleSkill(custom)}
                aria-pressed={true}
                className="rounded-sm border border-[#0284C7] bg-[#0284C7] px-2.5 py-1 font-mono text-xs font-semibold text-[#F7FBFE] whitespace-nowrap shrink-0"
              >
                [{custom}]
              </button>
            ))}
        </div>

        <form onSubmit={handleAddCustomSkillSubmit} className="mt-3 flex gap-2">
          <label htmlFor="custom-skill-input" className="sr-only">
            Add custom skill tag
          </label>
          <input
            id="custom-skill-input"
            type="text"
            value={customSkillInput}
            onChange={(e) => setCustomSkillInput(e.target.value)}
            placeholder="Add skill (e.g. ROS2, TensorRT)"
            className="w-full rounded-sm border border-[#B7D3E3] bg-[#F7FBFE] px-3 py-1.5 font-mono text-xs text-[#0B2031] placeholder:text-[#6E97B0] focus:border-[#0284C7] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Add custom skill"
            className="editorial-btn-secondary flex items-center justify-center px-3 py-1.5 text-xs font-semibold shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-sm border border-[#BE123C] bg-[#BE123C]/10 p-3 text-xs font-medium text-[#BE123C]"
        >
          {validationError}
        </div>
      )}

      <div className="mt-auto pt-2">
        <button
          type="button"
          onClick={onStartPipeline}
          disabled={isBusy}
          className="editorial-btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          <span>{isBusy ? 'Running LangGraph Pipeline...' : 'Analyze & Check Novelty'}</span>
        </button>
      </div>
    </aside>
  );
};
