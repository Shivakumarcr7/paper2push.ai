import React from 'react';
import { X, KeyRound, FolderSync, GitBranch, ShieldCheck } from 'lucide-react';

interface IntegrationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  dropboxPath: string;
  setDropboxPath: (val: string) => void;
  dropboxToken: string;
  setDropboxToken: (val: string) => void;
  githubToken: string;
  setGithubToken: (val: string) => void;
}

export const IntegrationsModal: React.FC<IntegrationsModalProps> = ({
  isOpen,
  onClose,
  dropboxPath,
  setDropboxPath,
  dropboxToken,
  setDropboxToken,
  githubToken,
  setGithubToken,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end bg-[#191816]/30 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="integrations-modal-title"
      onClick={onClose}
    >
      <div
        className="p2p-card mt-12 w-full max-w-md bg-[#F7F5EF] p-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#DCD6C8] pb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#266674]" aria-hidden="true" />
              <h2 id="integrations-modal-title" className="font-editorial text-lg font-medium text-[#191816]">
                Connections
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#5C5850]">
              Optional credentials for Dropbox paper sync and direct GitHub repository pushing.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close connections modal"
            className="rounded p-1 text-[#5C5850] hover:bg-[#E5DFD0] hover:text-[#191816]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="modal-dropbox-path" className="flex items-center gap-1.5 text-xs font-medium text-[#191816]">
              <FolderSync className="h-3.5 w-3.5 text-[#5C5850]" aria-hidden="true" />
              <span>Dropbox Folder Path (Optional)</span>
            </label>
            <input
              id="modal-dropbox-path"
              type="text"
              value={dropboxPath}
              onChange={(e) => setDropboxPath(e.target.value)}
              placeholder="/Capstone_2026_Papers"
              className="mt-1.5 w-full rounded-[5px] border border-[#C6BFAF] bg-[#FBF9F4] px-3 py-2 text-xs font-mono-tech text-[#191816] focus:border-[#191816] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="modal-dropbox-token" className="text-xs font-medium text-[#191816]">
                Dropbox OAuth Token (Optional)
              </label>
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] font-mono-tech ${
                  dropboxToken.trim()
                    ? 'bg-[#E3EFE8] text-[#2D6A4F]'
                    : 'bg-[#E5DFD0] text-[#5C5850]'
                }`}
              >
                {dropboxToken.trim() ? 'Connected' : 'Local Fallback'}
              </span>
            </div>
            <input
              id="modal-dropbox-token"
              type="password"
              value={dropboxToken}
              onChange={(e) => setDropboxToken(e.target.value)}
              placeholder="sl.B9x..."
              className="mt-1.5 w-full rounded-[5px] border border-[#C6BFAF] bg-[#FBF9F4] px-3 py-2 text-xs font-mono-tech text-[#191816] focus:border-[#191816] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="modal-github-token" className="flex items-center gap-1.5 text-xs font-medium text-[#191816]">
                <GitBranch className="h-3.5 w-3.5 text-[#5C5850]" aria-hidden="true" />
                <span>GitHub Personal Access Token (Optional)</span>
              </label>
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] font-mono-tech ${
                  githubToken.trim()
                    ? 'bg-[#E3EFE8] text-[#2D6A4F]'
                    : 'bg-[#E5DFD0] text-[#5C5850]'
                }`}
              >
                {githubToken.trim() ? 'PAT Ready' : 'ZIP Export Ready'}
              </span>
            </div>
            <input
              id="modal-github-token"
              type="password"
              value={githubToken}
              onChange={(e) => setGithubToken(e.target.value)}
              placeholder="ghp_..."
              className="mt-1.5 w-full rounded-[5px] border border-[#C6BFAF] bg-[#FBF9F4] px-3 py-2 text-xs font-mono-tech text-[#191816] focus:border-[#191816] focus:outline-none"
            />
          </div>

          <div className="rounded-[5px] border border-[#DCD6C8] bg-[#EFECE4] p-3 text-xs text-[#5C5850] flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-[#2D6A4F] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Tokens stay in browser memory and are optional. Leave blank to upload files directly and export via ZIP.
            </span>
          </div>
        </div>

        <div className="mt-5 flex justify-end border-t border-[#DCD6C8] pt-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[5px] bg-[#191816] px-4 py-2 text-xs font-semibold text-[#F7F5EF] hover:opacity-90 transition-opacity"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
