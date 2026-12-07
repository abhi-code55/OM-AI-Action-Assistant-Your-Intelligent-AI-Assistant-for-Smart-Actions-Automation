import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, PanelLeftOpen, VolumeX } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { ChatWorkspace } from './components/ChatWorkspace';
import { TasksView } from './components/TasksView';
import { NotebooksView } from './components/NotebooksView';
import { CodingStudioView } from './components/CodingStudioView';
import { Studio3DView } from './components/Studio3DView';
import { VoiceVisionView } from './components/VoiceVisionView';
import { ThoughtMapView } from './components/ThoughtMapView';
import { TranslateView } from './components/TranslateView';
import { FilesView } from './components/FilesView';
import { TerminalView } from './components/TerminalView';
import { SettingsView } from './components/SettingsView';
import { CodeSandboxModal } from './components/CodeSandboxModal';
import { decomposeGoal, sendChatMessage } from './services/api';
import {
  DEFAULT_PREFS,
  loadActiveChatId,
  loadConversations,
  loadFiles,
  loadNotebooks,
  loadPrefs,
  saveActiveChatId,
  saveConversations,
  saveFiles,
  saveNotebooks,
  savePrefs,
} from './utils/storage';
import type {
  AssistantMode,
  ChatAttachment,
  ChatMessage,
  Conversation,
  DiagnosticLog,
  GeminiModelId,
  NotebookItem,
  StoredFileItem,
  ToastItem,
  UserPreferences,
  WorkspaceView,
} from './types';

const VIEW_TITLES: Record<WorkspaceView, string> = {
  chat: 'Assistant Chat',
  tasks: 'Tasks & Goal Engine',
  notebooks: 'Notebooks',
  coding: 'Coding Studio',
  studio3d: '3D CAD Studio',
  voice: 'Voice & Vision Live',
  thoughtmap: 'Thought Map',
  translate: 'Translation Studio',
  files: 'Files & Data',
  terminal: 'Command CLI',
  settings: 'Settings & Diagnostics',
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function fileToText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsText(file);
  });
}

export default function App() {
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadPrefs());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeView, setActiveView] = useState<WorkspaceView>('chat');

  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeChatId, setActiveChatId] = useState<string | null>(() => loadActiveChatId());
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  const [notebooks, setNotebooks] = useState<NotebookItem[]>(() => loadNotebooks());
  const [files, setFiles] = useState<StoredFileItem[]>(() => loadFiles());
  const [diagnostics, setDiagnostics] = useState<DiagnosticLog[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [sandboxState, setSandboxState] = useState<{
    open: boolean;
    code: string;
    language: string;
  }>({ open: false, code: '', language: 'html' });

  const abortRef = useRef<AbortController | null>(null);

  // Sync theme on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'light') {
      root.classList.remove('dark');
      root.removeAttribute('data-theme');
    } else if (prefs.theme === 'cyber') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'cyber');
    } else {
      root.classList.add('dark');
      root.removeAttribute('data-theme');
    }
    savePrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveActiveChatId(activeChatId);
  }, [activeChatId]);

  // Ctrl+K shortcut for new chat
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handleNewChat();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const notify = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const logDiagnostic = useCallback(
    (source: DiagnosticLog['source'], severity: DiagnosticLog['severity'], message: string) => {
      setDiagnostics((prev) => [
        { id: `${Date.now()}-${Math.random()}`, timestamp: new Date().toISOString(), source, severity, message },
        ...prev.slice(0, 49),
      ]);
      if (severity === 'error') {
        notify(message, 'error');
      }
    },
    [notify]
  );

  const updatePrefs = useCallback((updates: Partial<UserPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...updates }));
  }, []);

  const activeChat = conversations.find((c) => c.id === activeChatId) || null;
  const activeMessages = activeChat?.messages || [];

  const handleNewChat = () => {
    setActiveChatId(null);
    setActiveView('chat');
  };

  const speakText = useCallback(
    (rawText: string) => {
      if (!('speechSynthesis' in window)) {
        notify('Text-to-speech is unavailable in this browser.', 'info');
        return;
      }
      window.speechSynthesis.cancel();
      const plain = rawText.replace(/```[\s\S]*?```/g, 'Code snippet omitted.').replace(/[#*_`>]/g, '');
      const utter = new SpeechSynthesisUtterance(plain.slice(0, 1400));
      utter.lang = prefs.language || 'en-US';
      utter.rate = prefs.voiceSpeed || 1.0;
      utter.onstart = () => setIsSpeaking(true);
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utter);
    },
    [notify, prefs.language, prefs.voiceSpeed]
  );

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  };

  const handleAddAttachments = async (fileList: FileList) => {
    const added: ChatAttachment[] = [];
    for (const file of Array.from(fileList)) {
      try {
        if (file.type.startsWith('image/')) {
          const base64Data = await fileToBase64(file);
          const previewUrl = `data:${file.type};base64,${base64Data}`;
          added.push({
            id: `att-${Date.now()}-${Math.random()}`,
            name: file.name,
            type: 'image',
            mimeType: file.type,
            size: file.size,
            base64Data,
            previewUrl,
          });
        } else {
          const textContent = await fileToText(file);
          added.push({
            id: `att-${Date.now()}-${Math.random()}`,
            name: file.name,
            type: 'file',
            mimeType: file.type || 'text/plain',
            size: file.size,
            textContent,
          });
        }
      } catch (err) {
        logDiagnostic('System', 'error', err instanceof Error ? err.message : 'File read failed');
      }
    }
    setPendingAttachments((prev) => [...prev, ...added]);
  };

  const handleSendMessage = async (rawPrompt: string) => {
    const text = rawPrompt.trim();
    const attachments = [...pendingAttachments];
    if (!text && attachments.length === 0) return;

    setPendingAttachments([]);
    setActiveView('chat');

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      text: text || `Analyze ${attachments.map((a) => a.name).join(', ')}`,
      timestamp: new Date().toISOString(),
      attachments,
    };

    let targetChatId = activeChatId;
    let baseMessages = activeMessages;

    if (!targetChatId) {
      targetChatId = `chat-${Date.now()}`;
      const newConv: Conversation = {
        id: targetChatId,
        title: (text || attachments[0]?.name || 'New Conversation').slice(0, 48),
        pinned: false,
        updatedAt: new Date().toISOString(),
        messages: [userMsg],
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveChatId(targetChatId);
      baseMessages = [];
    } else {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetChatId
            ? { ...c, updatedAt: new Date().toISOString(), messages: [...c.messages, userMsg] }
            : c
        )
      );
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);

    try {
      const attachmentsContext = attachments
        .filter((a) => a.type === 'file' && a.textContent)
        .map((a) => `File: ${a.name}\n\`\`\`\n${a.textContent?.slice(0, 12000)}\n\`\`\``)
        .join('\n\n');

      const images = attachments
        .filter((a) => a.type === 'image' && a.base64Data)
        .map((a) => ({ mimeType: a.mimeType, data: a.base64Data || '' }));

      const res = await sendChatMessage(
        {
          prompt: text || 'Analyze the attached files and summarize key findings.',
          mode: prefs.mode,
          model: prefs.model,
          history: baseMessages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          systemPrompt: prefs.systemPrompt,
          memoryFacts: prefs.memoryEnabled ? prefs.memoryFacts : [],
          language: prefs.language,
          attachmentsContext,
          images,
        },
        controller.signal
      );

      const replyText = res.text || '';
      const aiMsg: ChatMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        text: replyText,
        timestamp: new Date().toISOString(),
        mode: prefs.mode,
        modelUsed: res.modelUsed || prefs.model,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetChatId
            ? { ...c, updatedAt: new Date().toISOString(), messages: [...c.messages, aiMsg] }
            : c
        )
      );

      if (prefs.autoSpeak && replyText) {
        speakText(replyText);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        notify('Generation stopped.', 'info');
      } else {
        const message = err instanceof Error ? err.message : 'Request failed';
        logDiagnostic('API', 'error', message);
        const errMsg: ChatMessage = {
          id: `msg-${Date.now()}-err`,
          role: 'assistant',
          text: `**Request Error:** ${message}`,
          timestamp: new Date().toISOString(),
          error: true,
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetChatId
              ? { ...c, updatedAt: new Date().toISOString(), messages: [...c.messages, errMsg] }
              : c
          )
        );
      }
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
    }
  };

  const handleStopGeneration = () => {
    abortRef.current?.abort();
  };

  const handleExportChat = (id: string) => {
    const conv = conversations.find((c) => c.id === id);
    if (!conv) return;
    const md = [
      `# ${conv.title}`,
      '',
      ...conv.messages.map(
        (m) => `### ${m.role === 'user' ? 'You' : 'OM Assistant'}\n\n${m.text}\n`
      ),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${conv.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'chat'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Conversation exported as Markdown.', 'success');
  };

  const handleCreateTasksFromText = async (text: string) => {
    try {
      const created = await decomposeGoal(text.slice(0, 600));
      notify(`Added ${created.length} tasks to Tasks & Goals.`, 'success');
      setActiveView('tasks');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create tasks', 'error');
    }
  };

  const handleUploadStoredFiles = async (fileList: FileList) => {
    const next: StoredFileItem[] = [];
    for (const file of Array.from(fileList)) {
      try {
        if (file.type.startsWith('image/')) {
          const b64 = await fileToBase64(file);
          next.push({
            id: `file-${Date.now()}-${Math.random()}`,
            name: file.name,
            mimeType: file.type,
            size: file.size,
            content: '',
            previewUrl: `data:${file.type};base64,${b64}`,
            uploadedAt: new Date().toISOString(),
          });
        } else {
          const content = await fileToText(file);
          next.push({
            id: `file-${Date.now()}-${Math.random()}`,
            name: file.name,
            mimeType: file.type || 'text/plain',
            size: file.size,
            content,
            uploadedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        logDiagnostic('System', 'error', err instanceof Error ? err.message : 'Upload failed');
      }
    }
    const merged = [...next, ...files];
    setFiles(merged);
    saveFiles(merged);
    notify(`Uploaded ${next.length} file(s).`, 'success');
  };

  const handleAnalyzeStoredFile = (file: StoredFileItem) => {
    if (file.previewUrl) {
      const base64Data = file.previewUrl.split(',')[1] || '';
      setPendingAttachments([
        {
          id: `att-${Date.now()}`,
          name: file.name,
          type: 'image',
          mimeType: file.mimeType,
          size: file.size,
          base64Data,
          previewUrl: file.previewUrl,
        },
      ]);
    } else {
      setPendingAttachments([
        {
          id: `att-${Date.now()}`,
          name: file.name,
          type: 'file',
          mimeType: file.mimeType,
          size: file.size,
          textContent: file.content,
        },
      ]);
    }
    setActiveView('chat');
    notify(`Attached "${file.name}" to Chat.`, 'info');
  };

  const headerTitle =
    activeView === 'chat' ? activeChat?.title || 'New Chat' : VIEW_TITLES[activeView];

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar
        open={sidebarOpen}
        mobileOpen={mobileMenuOpen}
        activeView={activeView}
        conversations={conversations}
        activeChatId={activeChatId}
        onSelectView={setActiveView}
        onNewChat={handleNewChat}
        onSelectChat={(id) => {
          setActiveChatId(id);
          setActiveView('chat');
        }}
        onTogglePinChat={(id) =>
          setConversations((prev) =>
            prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
          )
        }
        onRenameChat={(id, title) =>
          setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)))
        }
        onExportChat={handleExportChat}
        onDeleteChat={(id) => {
          setConversations((prev) => prev.filter((c) => c.id !== id));
          if (activeChatId === id) setActiveChatId(null);
        }}
        onClearAllChats={() => {
          setConversations([]);
          setActiveChatId(null);
        }}
        onToggleCollapse={() => setSidebarOpen(false)}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Clean Top Bar */}
        <header className="h-14 px-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="hidden md:inline-flex p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate m-0">
              {headerTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isSpeaking && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer whitespace-nowrap"
              >
                <VolumeX className="w-3.5 h-3.5" />
                Stop Voice
              </button>
            )}

            <select
              value={prefs.mode}
              onChange={(e) => updatePrefs({ mode: e.target.value as AssistantMode })}
              aria-label="Assistant mode"
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
            >
              <option value="general">General</option>
              <option value="coding">Coding</option>
              <option value="data">Data Analyst</option>
              <option value="research">Research</option>
              <option value="writing">Writing</option>
              <option value="project">Project</option>
              <option value="career">Career</option>
              <option value="study">Study</option>
            </select>

            <select
              value={prefs.model}
              onChange={(e) => updatePrefs({ model: e.target.value as GeminiModelId })}
              aria-label="AI Model"
              className="hidden sm:block px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
            >
              <option value="gemini-4-hydrogen">Gemini Hydrogen</option>
              <option value="gemini-3.1-flash-lite">Flash Lite</option>
            </select>
          </div>
        </header>

        {/* Active View */}
        {activeView === 'chat' && (
          <ChatWorkspace
            messages={activeMessages}
            isGenerating={isGenerating}
            prefs={prefs}
            pendingAttachments={pendingAttachments}
            onAddAttachments={handleAddAttachments}
            onRemoveAttachment={(id) =>
              setPendingAttachments((prev) => prev.filter((a) => a.id !== id))
            }
            onSendMessage={handleSendMessage}
            onStopGeneration={handleStopGeneration}
            onRunCode={(code, language) => setSandboxState({ open: true, code, language })}
            onSpeakText={speakText}
            onCreateTasksFromText={handleCreateTasksFromText}
            onSwitchView={setActiveView}
            onLogDiagnostic={logDiagnostic}
          />
        )}

        {activeView === 'tasks' && <TasksView onNotify={notify} />}

        {activeView === 'notebooks' && (
          <NotebooksView
            notebooks={notebooks}
            onSaveNotebooks={(items) => {
              setNotebooks(items);
              saveNotebooks(items);
            }}
            onAskOm={(content) => handleSendMessage(`Analyze and expand on these notes:\n\n${content}`)}
            onConvertToTasks={handleCreateTasksFromText}
          />
        )}

        {activeView === 'coding' && (
          <CodingStudioView
            onRunInSandbox={(code, language) => setSandboxState({ open: true, code, language })}
            onNotify={notify}
          />
        )}

        {activeView === 'studio3d' && <Studio3DView onNotify={notify} />}

        {activeView === 'voice' && (
          <VoiceVisionView prefs={prefs} onUpdatePrefs={updatePrefs} onNotify={notify} />
        )}

        {activeView === 'thoughtmap' && <ThoughtMapView onNotify={notify} />}

        {activeView === 'translate' && (
          <TranslateView
            onSendToChat={(text) => handleSendMessage(text)}
            onNotify={notify}
          />
        )}

        {activeView === 'files' && (
          <FilesView
            files={files}
            onUploadFiles={handleUploadStoredFiles}
            onDeleteFile={(id) => {
              const next = files.filter((f) => f.id !== id);
              setFiles(next);
              saveFiles(next);
            }}
            onAnalyzeInChat={handleAnalyzeStoredFile}
          />
        )}

        {activeView === 'terminal' && (
          <TerminalView
            prefs={prefs}
            onUpdatePrefs={updatePrefs}
            onSwitchView={setActiveView}
            onNewChat={handleNewChat}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            prefs={prefs}
            diagnostics={diagnostics}
            onUpdatePrefs={updatePrefs}
            onClearDiagnostics={() => setDiagnostics([])}
            onClearAllData={() => {
              localStorage.clear();
              setConversations([]);
              setActiveChatId(null);
              setFiles([]);
              setPrefs(DEFAULT_PREFS);
              const defaultNb = loadNotebooks();
              setNotebooks(defaultNb);
              notify('Local workspace data cleared.', 'success');
            }}
          />
        )}
      </div>

      {/* Sandboxed Code Runner Modal */}
      <CodeSandboxModal
        open={sandboxState.open}
        code={sandboxState.code}
        language={sandboxState.language}
        onClose={() => setSandboxState((s) => ({ ...s, open: false }))}
      />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium shadow-lg ${
                t.type === 'error'
                  ? 'bg-rose-950/95 border-rose-500/40 text-rose-200'
                  : t.type === 'success'
                  ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
