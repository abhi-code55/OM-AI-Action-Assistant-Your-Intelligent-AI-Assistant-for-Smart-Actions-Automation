import React, { useState } from 'react';
import {
  Box,
  Check,
  Code2,
  Download,
  FileText,
  FolderOpen,
  GitBranch,
  Globe,
  KanbanSquare,
  MessageSquare,
  Mic,
  PanelLeftClose,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { Conversation, WorkspaceView } from '../types';

interface SidebarProps {
  open: boolean;
  mobileOpen: boolean;
  activeView: WorkspaceView;
  conversations: Conversation[];
  activeChatId: string | null;
  onSelectView: (view: WorkspaceView) => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onTogglePinChat: (id: string) => void;
  onRenameChat: (id: string, title: string) => void;
  onExportChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onClearAllChats: () => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

const TOOL_ITEMS: Array<{ id: WorkspaceView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'chat', label: 'Assistant Chat', icon: MessageSquare },
  { id: 'tasks', label: 'Tasks & Goals', icon: KanbanSquare },
  { id: 'notebooks', label: 'Notebooks', icon: FileText },
  { id: 'coding', label: 'Coding Studio', icon: Code2 },
  { id: 'studio3d', label: '3D CAD Studio', icon: Box },
  { id: 'voice', label: 'Voice & Vision Live', icon: Mic },
  { id: 'thoughtmap', label: 'Thought Map', icon: GitBranch },
  { id: 'translate', label: 'Translate', icon: Globe },
  { id: 'files', label: 'Files & Data', icon: FolderOpen },
  { id: 'terminal', label: 'Command CLI', icon: Terminal },
];

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  mobileOpen,
  activeView,
  conversations,
  activeChatId,
  onSelectView,
  onNewChat,
  onSelectChat,
  onTogglePinChat,
  onRenameChat,
  onExportChat,
  onDeleteChat,
  onClearAllChats,
  onToggleCollapse,
  onCloseMobile,
}) => {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const filtered = conversations
    .filter((c) => c.title.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const startRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const commitRename = (id: string) => {
    const trimmed = editTitle.trim();
    if (trimmed) onRenameChat(id, trimmed);
    setEditingId(null);
  };

  const asideClasses = [
    'flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-200 z-40 shrink-0',
    'fixed inset-y-0 left-0 w-[264px] md:static',
    mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
    open ? 'md:w-[264px]' : 'md:w-0 md:overflow-hidden md:border-r-0',
  ].join(' ');

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside className={asideClasses} aria-label="Workspace navigation">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 h-14 border-b border-[var(--border-subtle)] shrink-0">
          <button
            type="button"
            onClick={() => {
              onSelectView('chat');
              onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" aria-hidden="true">
              <defs>
                <linearGradient id="omGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" />
                  <stop offset="100%" stopColor="#6366f1" />
                </linearGradient>
              </defs>
              <circle cx="16" cy="16" r="13" fill="none" stroke="url(#omGrad)" strokeWidth="2.5" />
              <path d="M10 21V11l6 6 6-6v10" fill="none" stroke="url(#omGrad)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="font-display font-bold text-base tracking-tight text-[var(--text-primary)] whitespace-nowrap">
              OM Assistant
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden md:inline-flex p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        {/* New Chat + Search */}
        <div className="p-3 space-y-2 border-b border-[var(--border-subtle)] shrink-0">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <Plus className="w-4 h-4" />
              New Chat
            </span>
            <kbd className="text-[11px] opacity-80 font-mono">Ctrl+K</kbd>
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </div>

        {/* Scrollable Tools & History */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
          <div>
            <div className="px-2 pb-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
              Workspace Tools
            </div>
            <nav className="space-y-0.5">
              {TOOL_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectView(item.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Chat History */}
          <div>
            <div className="flex items-center justify-between px-2 pb-1.5">
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                Recent Chats
              </span>
              {conversations.length > 0 && (
                confirmClearAll ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllChats();
                        setConfirmClearAll(false);
                      }}
                      className="text-[11px] text-rose-500 font-medium hover:underline cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="text-[11px] text-[var(--text-muted)] hover:underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="text-[11px] text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                  >
                    Clear all
                  </button>
                )
              )}
            </div>

            {filtered.length === 0 ? (
              <div className="px-2.5 py-2 text-xs text-[var(--text-muted)]">
                {search ? 'No matching chats.' : 'No saved conversations yet.'}
              </div>
            ) : (
              <div className="space-y-0.5">
                {filtered.map((conv) => {
                  const isActive = activeView === 'chat' && conv.id === activeChatId;
                  return (
                    <div
                      key={conv.id}
                      className={`group flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
                        isActive
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {editingId === conv.id ? (
                        <div className="flex items-center gap-1 flex-1 min-w-0">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(conv.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="flex-1 min-w-0 px-1.5 py-0.5 text-xs rounded bg-[var(--bg-surface)] border border-[var(--accent-primary)] text-[var(--text-primary)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(conv.id)}
                            className="p-1 text-emerald-500 cursor-pointer"
                            aria-label="Save title"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectChat(conv.id);
                              onCloseMobile();
                            }}
                            className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer"
                          >
                            {conv.pinned && <Pin className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />}
                            <span className="truncate">{conv.title}</span>
                          </button>
                          <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onTogglePinChat(conv.id)}
                              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                              title={conv.pinned ? 'Unpin' : 'Pin'}
                            >
                              <Pin className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => startRename(conv)}
                              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                              title="Rename"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onExportChat(conv.id)}
                              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                              title="Export Markdown"
                            >
                              <Download className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteChat(conv.id)}
                              className="p-1 rounded text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Settings Trigger */}
        <div className="p-3 border-t border-[var(--border-subtle)] shrink-0">
          <button
            type="button"
            onClick={() => {
              onSelectView('settings');
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              activeView === 'settings'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Settings className="w-4 h-4" />
              Settings & Diagnostics
            </span>
          </button>
        </div>
      </aside>
    </>
  );
};
