import React, { useRef, useState } from 'react';
import { FileText, MessageSquare, Trash2, Upload } from 'lucide-react';
import type { StoredFileItem } from '../types';
import { CsvChartCard } from './CsvChartCard';

interface FilesViewProps {
  files: StoredFileItem[];
  onUploadFiles: (fileList: FileList) => void;
  onDeleteFile: (id: string) => void;
  onAnalyzeInChat: (file: StoredFileItem) => void;
}

export const FilesView: React.FC<FilesViewProps> = ({
  files,
  onUploadFiles,
  onDeleteFile,
  onAnalyzeInChat,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(files[0]?.id || null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = files.find((f) => f.id === selectedId) || files[0] || null;

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[var(--bg-canvas)]">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Dropzone */}
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files?.length) onUploadFiles(e.dataTransfer.files);
          }}
          className="border-2 border-dashed border-[var(--border-subtle)] hover:border-[var(--accent-primary)] rounded-xl p-8 text-center bg-[var(--bg-surface)] cursor-pointer transition-colors"
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".csv,.json,.txt,.md,.js,.ts,.py,.html,.css,.sql,image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) onUploadFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <Upload className="w-7 h-7 mx-auto mb-2 text-[var(--accent-primary)]" />
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            Drop files here or click to upload
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">
            CSV datasets (with auto-charts), JSON, source code, Markdown, TXT, and images
          </div>
        </div>

        {/* File List + Inspector */}
        {files.length === 0 ? (
          <div className="p-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center text-sm text-[var(--text-muted)]">
            No files uploaded yet. Upload a CSV or document above to inspect and visualize it.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-1.5">
              <div className="px-2 py-1 text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                Stored Files ({files.length})
              </div>
              {files.map((f) => (
                <div
                  key={f.id}
                  onClick={() => setSelectedId(f.id)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer ${
                    selected?.id === f.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{f.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      {formatBytes(f.size)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteFile(f.id);
                      }}
                      className="p-1 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                      title="Delete file"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {selected && (
              <div className="lg:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {selected.name}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] tabular-nums">
                      {selected.mimeType || 'text/plain'} · {formatBytes(selected.size)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAnalyzeInChat(selected)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Analyze in Chat
                  </button>
                </div>

                {selected.name.toLowerCase().endsWith('.csv') && selected.content && (
                  <CsvChartCard fileName={selected.name} csvText={selected.content} />
                )}

                {selected.previewUrl ? (
                  <img
                    src={selected.previewUrl}
                    alt={selected.name}
                    referrerPolicy="no-referrer"
                    className="max-h-72 rounded-lg border border-[var(--border-subtle)] object-contain"
                  />
                ) : (
                  <pre className="p-3.5 rounded-lg bg-[#0b101b] text-slate-100 font-mono text-xs overflow-auto max-h-80 m-0 whitespace-pre-wrap">
                    {selected.content.slice(0, 12000)}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
