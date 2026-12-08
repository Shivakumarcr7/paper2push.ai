import React, { useState } from 'react';
import { FolderSync, Upload, FileText, Trash2, Plus, Play } from 'lucide-react';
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
      aria-label="Workspace Ingestion & Student Stack Configuration"
      className="flex flex-col gap-6 border-r border-slate-800 bg-slate-900/50 p-6 lg:w-96 lg:shrink-0"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-100">01. Dropbox Workspace Ingestion</h2>
        <p className="mt-1 text-xs text-slate-400">
          Connect a Dropbox folder containing dumped reference PDFs and notes, or use direct upload below.
        </p>

        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="dropbox-folder-input" className="block text-xs font-medium text-slate-300">
              Dropbox Folder Path
            </label>
            <div className="mt-1 flex items-center rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
              <FolderSync className="mr-2 h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
              <input
                id="dropbox-folder-input"
                type="text"
                value={dropboxPath}
                onChange={(e) => setDropboxPath(e.target.value)}
                placeholder="/Capstone_2026_Dump"
                className="w-full bg-transparent text-xs font-mono text-slate-100 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="dropbox-token-input" className="block text-xs font-medium text-slate-300">
                Dropbox Token (Optional)
              </label>
              <input
                id="dropbox-token-input"
                type="password"
                value={dropboxToken}
                onChange={(e) => setDropboxToken(e.target.value)}
                placeholder="sl.B9x..."
                className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="github-pat-input" className="block text-xs font-medium text-slate-300">
                GitHub PAT (Optional)
              </label>
              <input
                id="github-pat-input"
                type="password"
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder="ghp_..."
                className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800 pt-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-100">02. Local PDF & Notes Fallback</h2>
          <button
            type="button"
            onClick={() => setShowNoteForm(!showNoteForm)}
            className="text-xs font-medium text-indigo-400 hover:text-indigo-300 whitespace-nowrap shrink-0"
          >
            {showNoteForm ? 'Close Note Editor' : '+ Add Rough Note'}
          </button>
        </div>

        <label
          htmlFor="reference-file-upload"
          className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-slate-950/70 px-4 py-4 text-center transition-colors hover:border-indigo-500/70 hover:bg-slate-900"
        >
          <Upload className="h-5 w-5 text-indigo-400" aria-hidden="true" />
          <span className="mt-1.5 text-xs font-medium text-slate-200">
            Upload Reference PDFs, .txt, or .md Notes
          </span>
          <span className="mt-0.5 text-xs text-slate-500">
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
          <form onSubmit={handleAddInlineNote} className="mt-3 space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
            <label htmlFor="note-title-input" className="block text-xs font-medium text-slate-300">
              Note Filename
            </label>
            <input
              id="note-title-input"
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="rough_capstone_idea.md"
              className="w-full rounded border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-slate-100"
            />
            <label htmlFor="note-content-input" className="block text-xs font-medium text-slate-300">
              Research Problem or Idea Notes
            </label>
            <textarea
              id="note-content-input"
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Describe baseline method, target dataset, or problem statement..."
              className="w-full rounded border border-slate-800 bg-slate-900 p-2 text-xs text-slate-100"
            />
            <button
              type="submit"
              className="w-full rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Save Note to Workspace
            </button>
          </form>
        )}

        <div className="mt-3 space-y-2">
          {documents.map((doc, idx) => (
            <div
              key={`${doc.name}-${idx}`}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <FileText className="h-3.5 w-3.5 shrink-0 text-indigo-400" aria-hidden="true" />
                <span className="truncate font-mono text-slate-200">{doc.name}</span>
                <span className="text-slate-500 shrink-0">· {doc.content.length} chars</span>
              </div>
              <button
                type="button"
                onClick={() => onRemoveDocument(idx)}
                aria-label={`Remove ${doc.name}`}
                className="ml-2 text-slate-500 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-slate-800 pt-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-100">03. Student Technical Stack</h2>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {selectedSkills.length} selected
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Agent 2 matches these capabilities against baseline papers to synthesize novel upgrades.
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Skill Tag Selector">
          {AVAILABLE_SKILLS.map((skill) => {
            const active = selectedSkills.includes(skill);
            return (
              <button
                key={skill}
                type="button"
                onClick={() => onToggleSkill(skill)}
                aria-pressed={active}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {skill}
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
                className="rounded-md bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
              >
                {custom}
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
            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Add custom skill"
            className="flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200"
        >
          {validationError}
        </div>
      )}

      <div className="mt-auto pt-2">
        <button
          type="button"
          onClick={onStartPipeline}
          disabled={isBusy}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          <span>{isBusy ? 'Running LangGraph Pipeline...' : 'Analyze & Check Novelty'}</span>
        </button>
      </div>
    </aside>
  );
};
