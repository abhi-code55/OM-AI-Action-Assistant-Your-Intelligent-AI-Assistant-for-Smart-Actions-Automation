import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { fetchHealth, type HealthResponse } from '../services/api';
import type { AppTheme, DiagnosticLog, UserPreferences } from '../types';

interface SettingsViewProps {
  prefs: UserPreferences;
  diagnostics: DiagnosticLog[];
  onUpdatePrefs: (updates: Partial<UserPreferences>) => void;
  onClearDiagnostics: () => void;
  onClearAllData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  prefs,
  diagnostics,
  onUpdatePrefs,
  onClearDiagnostics,
  onClearAllData,
}) => {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthErr, setHealthErr] = useState<string>('');
  const [checking, setChecking] = useState(false);
  const [newFact, setNewFact] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const checkHealth = async () => {
    setChecking(true);
    setHealthErr('');
    try {
      const h = await fetchHealth();
      setHealth(h);
    } catch (err) {
      setHealthErr(err instanceof Error ? err.message : 'Unable to reach server');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  const addMemoryFact = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFact.trim();
    if (!clean) return;
    if (!prefs.memoryFacts.includes(clean)) {
      onUpdatePrefs({ memoryFacts: [...prefs.memoryFacts, clean] });
    }
    setNewFact('');
  };

  const removeMemoryFact = (fact: string) => {
    onUpdatePrefs({ memoryFacts: prefs.memoryFacts.filter((f) => f !== fact) });
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[var(--bg-canvas)]">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Appearance & Behavior */}
        <section className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)] m-0">
            Appearance & Workspace Preferences
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">Theme</label>
              <select
                value={prefs.theme}
                onChange={(e) => onUpdatePrefs({ theme: e.target.value as AppTheme })}
                className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              >
                <option value="dark">Obsidian Dark</option>
                <option value="cyber">Cyber Cyan</option>
                <option value="light">Clean Light</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">
                Speech Language / Locale
              </label>
              <select
                value={prefs.language}
                onChange={(e) => onUpdatePrefs({ language: e.target.value })}
                className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              >
                <option value="en-US">English (US)</option>
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">Hindi (हिन्दी)</option>
                <option value="es-ES">Spanish (Español)</option>
                <option value="fr-FR">French (Français)</option>
                <option value="de-DE">German (Deutsch)</option>
                <option value="ja-JP">Japanese (日本語)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 text-sm text-[var(--text-secondary)]">
            <label className="flex items-center justify-between cursor-pointer">
              <span>Press Enter to send message (Shift+Enter for new line)</span>
              <input
                type="checkbox"
                checked={prefs.enterToSend}
                onChange={(e) => onUpdatePrefs({ enterToSend: e.target.checked })}
                className="accent-[var(--accent-primary)]"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Auto-scroll to latest response</span>
              <input
                type="checkbox"
                checked={prefs.autoScroll}
                onChange={(e) => onUpdatePrefs({ autoScroll: e.target.checked })}
                className="accent-[var(--accent-primary)]"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Automatically read assistant replies aloud</span>
              <input
                type="checkbox"
                checked={prefs.autoSpeak}
                onChange={(e) => onUpdatePrefs({ autoSpeak: e.target.checked })}
                className="accent-[var(--accent-primary)]"
              />
            </label>
            <div className="flex items-center justify-between gap-4">
              <span>
                Speech Rate:{' '}
                <strong className="font-mono tabular-nums">{prefs.voiceSpeed.toFixed(1)}x</strong>
              </span>
              <input
                type="range"
                min={0.7}
                max={1.5}
                step={0.1}
                value={prefs.voiceSpeed}
                onChange={(e) => onUpdatePrefs({ voiceSpeed: Number(e.target.value) })}
                className="w-40 accent-[var(--accent-primary)]"
              />
            </div>
          </div>
        </section>

        {/* Custom Instructions & Long-Term Memory */}
        <section className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)] m-0">
            Custom Instructions & Memory
          </h2>

          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1.5">
              Custom System Instructions
            </label>
            <textarea
              rows={3}
              value={prefs.systemPrompt}
              onChange={(e) => onUpdatePrefs({ systemPrompt: e.target.value })}
              placeholder="e.g. Prefer TypeScript examples with concise explanations..."
              className="w-full p-3 rounded-lg text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] resize-y"
            />
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center justify-between text-sm text-[var(--text-secondary)] cursor-pointer">
              <span>Include remembered facts in chat requests</span>
              <input
                type="checkbox"
                checked={prefs.memoryEnabled}
                onChange={(e) => onUpdatePrefs({ memoryEnabled: e.target.checked })}
                className="accent-[var(--accent-primary)]"
              />
            </label>

            {prefs.memoryFacts.length > 0 && (
              <div className="space-y-1.5">
                {prefs.memoryFacts.map((fact) => (
                  <div
                    key={fact}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)]"
                  >
                    <span>{fact}</span>
                    <button
                      type="button"
                      onClick={() => removeMemoryFact(fact)}
                      className="text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                      aria-label="Remove memory"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={addMemoryFact} className="flex gap-2">
              <input
                type="text"
                value={newFact}
                onChange={(e) => setNewFact(e.target.value)}
                placeholder="Add a preference or fact to remember..."
                className="flex-1 px-3 py-2 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                disabled={!newFact.trim()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>
          </div>
        </section>

        {/* Server Diagnostics & Event Log */}
        <section className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--text-primary)] m-0">
              System Diagnostics
            </h2>
            <button
              type="button"
              onClick={checkHealth}
              disabled={checking}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              Check Health
            </button>
          </div>

          {healthErr ? (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
              {healthErr}
            </div>
          ) : health ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                <div className="text-[var(--text-muted)]">Backend Status</div>
                <div className="mt-1 font-semibold text-emerald-500">{health.status}</div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                <div className="text-[var(--text-muted)]">Server Gemini Secret</div>
                <div
                  className={`mt-1 font-semibold ${
                    health.geminiConfigured ? 'text-emerald-500' : 'text-amber-500'
                  }`}
                >
                  {health.geminiConfigured ? 'Configured' : 'Missing in Secrets'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                <div className="text-[var(--text-muted)]">Default Model</div>
                <div className="mt-1 font-mono text-[var(--text-primary)]">{health.defaultModel}</div>
              </div>
            </div>
          ) : null}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Recent Client Events ({diagnostics.length})</span>
              {diagnostics.length > 0 && (
                <button
                  type="button"
                  onClick={onClearDiagnostics}
                  className="hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Clear log
                </button>
              )}
            </div>
            {diagnostics.length === 0 ? (
              <div className="p-3 rounded-lg bg-[var(--bg-elevated)] text-xs text-[var(--text-muted)]">
                No warnings or errors logged in this session.
              </div>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-1.5">
                {diagnostics.map((d) => (
                  <div
                    key={d.id}
                    className="p-2.5 rounded-lg bg-[var(--bg-elevated)] text-xs flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        [{d.source} · {d.severity}]
                      </span>{' '}
                      <span className="text-[var(--text-secondary)]">{d.message}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                      {new Date(d.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Local Storage Reset */}
        <section className="p-5 rounded-xl border border-rose-500/25 bg-rose-500/5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Reset Local Workspace Data
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              Clears saved chats, notebooks, uploaded files, and local preferences from this browser.
            </div>
          </div>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-500 text-white cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
            >
              Reset Local Data
            </button>
          )}
        </section>
      </div>
    </div>
  );
};
