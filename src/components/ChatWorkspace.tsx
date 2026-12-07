import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Box,
  Check,
  Code2,
  Copy,
  FileText,
  Image as ImageIcon,
  KanbanSquare,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AssistantMode,
  ChatAttachment,
  ChatMessage,
  UserPreferences,
  WorkspaceView,
} from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';
import { CsvChartCard } from './CsvChartCard';

interface ChatWorkspaceProps {
  messages: ChatMessage[];
  isGenerating: boolean;
  prefs: UserPreferences;
  pendingAttachments: ChatAttachment[];
  onAddAttachments: (files: FileList) => void;
  onRemoveAttachment: (id: string) => void;
  onSendMessage: (text: string) => void;
  onStopGeneration: () => void;
  onRunCode: (code: string, language: string) => void;
  onSpeakText: (text: string) => void;
  onCreateTasksFromText: (text: string) => void;
  onSwitchView: (view: WorkspaceView) => void;
  onLogDiagnostic: (source: 'API' | 'Voice' | 'Sandbox' | '3D' | 'System', severity: 'info' | 'warning' | 'error', message: string) => void;
}

const STARTER_PROMPTS: Array<{
  title: string;
  subtitle: string;
  prompt: string;
  mode?: AssistantMode;
}> = [
  {
    title: 'Build a full-stack feature plan',
    subtitle: 'Think · Plan · Act · Achieve roadmap with milestones',
    prompt: 'Create a practical architecture and milestone plan for a real-time collaborative task board.',
  },
  {
    title: 'Write & test interactive code',
    subtitle: 'Run HTML, CSS, and JavaScript directly in the sandbox',
    prompt: 'Build a clean responsive HTML/CSS/JS Pomodoro timer widget with start, pause, and reset.',
  },
  {
    title: 'Analyze data or CSV metrics',
    subtitle: 'Compute statistics and interpret trends accurately',
    prompt: 'Explain the key statistical metrics to inspect when cleaning a noisy sales CSV dataset.',
  },
  {
    title: 'Explain a complex topic clearly',
    subtitle: 'First-principles breakdown with concise examples',
    prompt: 'Explain how WebSockets differ from Server-Sent Events and when to choose each.',
  },
];

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  messages,
  isGenerating,
  prefs,
  pendingAttachments,
  onAddAttachments,
  onRemoveAttachment,
  onSendMessage,
  onStopGeneration,
  onRunCode,
  onSpeakText,
  onCreateTasksFromText,
  onSwitchView,
  onLogDiagnostic,
}) => {
  const [input, setInput] = useState('');
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (prefs.autoScroll) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isGenerating, prefs.autoScroll]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [input]);

  const handleSubmit = () => {
    if (isGenerating) return;
    const trimmed = input.trim();
    if (!trimmed && pendingAttachments.length === 0) return;
    setInput('');
    setPlusMenuOpen(false);
    onSendMessage(trimmed);
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const toggleVoiceDictation = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (e: { error: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (e: { error: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      onLogDiagnostic('Voice', 'warning', 'SpeechRecognition API is not supported in this browser.');
      return;
    }

    try {
      const rec = new Recognition();
      rec.lang = prefs.language || 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0]?.transcript || '';
        }
        setInput(transcript.trim());
      };
      rec.onerror = (err) => {
        onLogDiagnostic('Voice', 'error', `Dictation error: ${err.error}`);
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch (err) {
      onLogDiagnostic('Voice', 'error', err instanceof Error ? err.message : 'Unable to start microphone.');
      setListening(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[var(--bg-canvas)]">
      {/* Scrollable Stream */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-3xl mx-auto">
          {messages.length === 0 ? (
            <div className="pt-8 sm:pt-14 pb-8 space-y-8">
              <div className="space-y-2.5 text-center">
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
                  Where should we start?
                </h1>
                <p className="text-sm text-[var(--text-muted)]">
                  Think · Plan · Act · Achieve — ask a question, attach files, or launch a studio tool.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => onSendMessage(item.prompt)}
                    className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer space-y-1"
                  >
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {item.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 ${
                        isUser
                          ? 'bg-[var(--accent-primary)] text-white'
                          : msg.error
                          ? 'bg-rose-500/10 border border-rose-500/30 text-[var(--text-primary)]'
                          : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                      }`}
                    >
                      {/* Attachments on message */}
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mb-2.5 space-y-2">
                          <div className="flex flex-wrap gap-2">
                            {msg.attachments.map((att) =>
                              att.type === 'image' && att.previewUrl ? (
                                <img
                                  key={att.id}
                                  src={att.previewUrl}
                                  alt={att.name}
                                  referrerPolicy="no-referrer"
                                  className="max-h-48 rounded-lg border border-white/15 object-contain"
                                />
                              ) : (
                                <div
                                  key={att.id}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-black/20"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>{att.name}</span>
                                </div>
                              )
                            )}
                          </div>
                          {msg.attachments
                            .filter((a) => a.name.toLowerCase().endsWith('.csv') && a.textContent)
                            .map((csvAtt) => (
                              <CsvChartCard
                                key={`chart-${csvAtt.id}`}
                                fileName={csvAtt.name}
                                csvText={csvAtt.textContent || ''}
                              />
                            ))}
                        </div>
                      )}

                      {isUser ? (
                        <div className="whitespace-pre-wrap text-[15px] leading-relaxed">
                          {msg.text}
                        </div>
                      ) : (
                        <MarkdownRenderer content={msg.text} onRunCode={onRunCode} />
                      )}
                    </div>

                    {/* Message Actions & Quiet Metadata */}
                    <div className="mt-1.5 px-1 flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                      <span>
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {!isUser && msg.modelUsed ? ` · ${msg.modelUsed}` : ''}
                      </span>
                      {!isUser && !msg.error && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                            title="Copy response"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                          </button>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onSpeakText(msg.text)}
                            className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                            title="Read aloud"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>Listen</span>
                          </button>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onCreateTasksFromText(msg.text)}
                            className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                            title="Convert response into actionable tasks"
                          >
                            <KanbanSquare className="w-3 h-3" />
                            <span>To Tasks</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {isGenerating && (
                <div className="flex items-start">
                  <div className="rounded-2xl px-4 py-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-muted)]">
                    Thinking...
                  </div>
                </div>
              )}
              <div ref={scrollEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Prompt Dock */}
      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 shrink-0">
        <div className="max-w-3xl mx-auto space-y-2">
          {/* Attachment Previews */}
          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {pendingAttachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                >
                  {att.type === 'image' && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="w-6 h-6 rounded object-cover"
                    />
                  ) : (
                    <FileText className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  )}
                  <span className="max-w-[160px] truncate">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(att.id)}
                    className="text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                    aria-label={`Remove ${att.name}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Hidden File Inputs */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".txt,.md,.csv,.json,.js,.ts,.tsx,.py,.html,.css,.sql,.xml"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) onAddAttachments(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={imageInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) onAddAttachments(e.target.files);
              e.target.value = '';
            }}
          />

          {/* Input Capsule */}
          <div className="relative flex items-end gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 focus-within:border-[var(--accent-primary)] transition-colors">
            {/* + Popover Menu */}
            {plusMenuOpen && (
              <div className="absolute bottom-full left-0 mb-2 w-64 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl p-1.5 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    imageInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                  <div>
                    <div className="font-medium">Upload Image</div>
                    <div className="text-[11px] text-[var(--text-muted)]">Analyze screenshots or photos</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <Paperclip className="w-4 h-4 text-[var(--accent-primary)]" />
                  <div>
                    <div className="font-medium">Attach Document or CSV</div>
                    <div className="text-[11px] text-[var(--text-muted)]">Code, CSV charts, JSON, Markdown</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    onSwitchView('coding');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <Code2 className="w-4 h-4 text-[var(--accent-primary)]" />
                  <div>
                    <div className="font-medium">Open Coding Studio</div>
                    <div className="text-[11px] text-[var(--text-muted)]">Multi-language editor & preview</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    onSwitchView('studio3d');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <Box className="w-4 h-4 text-[var(--accent-primary)]" />
                  <div>
                    <div className="font-medium">Open 3D CAD Studio</div>
                    <div className="text-[11px] text-[var(--text-muted)]">Interactive exploded view models</div>
                  </div>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setPlusMenuOpen((v) => !v)}
              className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer shrink-0"
              title="Add attachments or open tools"
              aria-label="Add attachments or open tools"
            >
              <Plus className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="hidden sm:inline-flex p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer shrink-0"
              title="Upload image"
              aria-label="Upload image"
            >
              <ImageIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hidden sm:inline-flex p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer shrink-0"
              title="Attach file"
              aria-label="Attach file"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && prefs.enterToSend) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                listening
                  ? 'Listening to your voice...'
                  : 'Ask OM anything, paste code, or attach a CSV or image...'
              }
              className="flex-1 bg-transparent resize-none border-0 outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] py-2 px-1 max-h-40"
            />

            <button
              type="button"
              onClick={toggleVoiceDictation}
              className={`p-2 rounded-xl transition-colors cursor-pointer shrink-0 ${
                listening
                  ? 'bg-rose-500 text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
              title={listening ? 'Stop dictation' : 'Voice dictation'}
              aria-label={listening ? 'Stop dictation' : 'Voice dictation'}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {isGenerating ? (
              <button
                type="button"
                onClick={onStopGeneration}
                className="p-2 rounded-xl bg-rose-500 text-white hover:bg-rose-600 transition-colors cursor-pointer shrink-0"
                title="Stop generating"
                aria-label="Stop generating"
              >
                <Square className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!input.trim() && pendingAttachments.length === 0}
                className="p-2 rounded-xl bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                title="Send message"
                aria-label="Send message"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="text-center text-[11px] text-[var(--text-muted)]">
            OM AI Assistant can make mistakes. Verify critical code and data outputs.
          </div>
        </div>
      </div>
    </div>
  );
};
