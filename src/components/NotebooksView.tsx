import React, { useState } from 'react';
import { Download, KanbanSquare, MessageSquare, Plus, Trash2 } from 'lucide-react';
import type { NotebookItem } from '../types';

interface NotebooksViewProps {
  notebooks: NotebookItem[];
  onSaveNotebooks: (items: NotebookItem[]) => void;
  onAskOm: (content: string) => void;
  onConvertToTasks: (content: string) => void;
}

const TEMPLATES: Record<'executive' | 'spec' | 'research', string> = {
  executive: `# Executive Brief\n\n## Objective\nState the core outcome and measurable success criteria.\n\n## Key Recommendations\n- Primary action item\n- Resource requirements\n- Timeline estimate\n`,
  spec: `# Technical Specification\n\n## Architecture Overview\nDescribe components, interfaces, and data flow.\n\n## API Contracts\n- Endpoint:\n- Input schema:\n- Error handling:\n`,
  research: `# Research Synthesis\n\n## Core Question\nWhat are we evaluating?\n\n## Trade-offs & Findings\n| Option | Strengths | Risks |\n| --- | --- | --- |\n| Approach A | Fast setup | Limited scale |\n`,
};

export const NotebooksView: React.FC<NotebooksViewProps> = ({
  notebooks,
  onSaveNotebooks,
  onAskOm,
  onConvertToTasks,
}) => {
  const [activeId, setActiveId] = useState<string>(notebooks[0]?.id || '');

  const active = notebooks.find((n) => n.id === activeId) || notebooks[0];

  const handleCreate = () => {
    const newNb: NotebookItem = {
      id: `nb-${Date.now()}`,
      title: `Untitled Note ${notebooks.length + 1}`,
      content: '',
      updatedAt: new Date().toISOString(),
    };
    const next = [newNb, ...notebooks];
    onSaveNotebooks(next);
    setActiveId(newNb.id);
  };

  const handleUpdate = (updates: Partial<NotebookItem>) => {
    if (!active) return;
    const next = notebooks.map((n) =>
      n.id === active.id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n
    );
    onSaveNotebooks(next);
  };

  const handleDelete = (id: string) => {
    if (notebooks.length <= 1) return;
    const next = notebooks.filter((n) => n.id !== id);
    onSaveNotebooks(next);
    if (activeId === id) setActiveId(next[0].id);
  };

  const handleExport = () => {
    if (!active) return;
    const blob = new Blob([active.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'notebook'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wordCount = active?.content.trim() ? active.content.trim().split(/\s+/).length : 0;

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0 bg-[var(--bg-canvas)]">
      {/* Notebook List */}
      <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-muted)]">Notebooks</span>
          <button
            type="button"
            onClick={handleCreate}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
        </div>
        <div className="flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto">
          {notebooks.map((nb) => (
            <div
              key={nb.id}
              className={`group flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg text-xs cursor-pointer shrink-0 ${
                active?.id === nb.id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
              onClick={() => setActiveId(nb.id)}
            >
              <span className="truncate">{nb.title || 'Untitled'}</span>
              {notebooks.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(nb.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                  title="Delete notebook"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Editor Area */}
      {active && (
        <div className="flex-1 flex flex-col min-h-0 p-4 sm:p-6 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={active.title}
              onChange={(e) => handleUpdate({ title: e.target.value })}
              placeholder="Notebook Title..."
              className="flex-1 min-w-[200px] px-3 py-2 rounded-lg text-base font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onAskOm(active.content)}
                disabled={!active.content.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Ask OM
              </button>
              <button
                type="button"
                onClick={() => onConvertToTasks(active.content)}
                disabled={!active.content.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40 cursor-pointer"
              >
                <KanbanSquare className="w-3.5 h-3.5" />
                To Tasks
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export .md
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[var(--text-muted)]">Insert template:</span>
            {(['executive', 'spec', 'research'] as const).map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() =>
                  handleUpdate({
                    content: active.content ? `${active.content}\n\n${TEMPLATES[tpl]}` : TEMPLATES[tpl],
                  })
                }
                className="px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer capitalize"
              >
                {tpl}
              </button>
            ))}
          </div>

          <textarea
            value={active.content}
            onChange={(e) => handleUpdate({ content: e.target.value })}
            placeholder="Write project notes, system designs, research findings, or meeting drafts..."
            className="flex-1 w-full p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm font-mono leading-relaxed text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] resize-none"
          />

          <div className="flex items-center justify-between text-xs text-[var(--text-muted)] tabular-nums">
            <span>{wordCount} words</span>
            <span>
              Updated {new Date(active.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
