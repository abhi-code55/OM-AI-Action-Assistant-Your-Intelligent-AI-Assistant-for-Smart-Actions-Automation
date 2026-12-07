import React, { useState } from 'react';
import { ArrowLeftRight, Copy, MessageSquare, Volume2 } from 'lucide-react';
import { translateText } from '../services/api';

interface TranslateViewProps {
  onSendToChat: (text: string) => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const LANGUAGES = [
  { code: 'en-US', label: 'English' },
  { code: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { code: 'es-ES', label: 'Spanish (Español)' },
  { code: 'fr-FR', label: 'French (Français)' },
  { code: 'de-DE', label: 'German (Deutsch)' },
  { code: 'ja-JP', label: 'Japanese (日本語)' },
  { code: 'zh-CN', label: 'Chinese (中文)' },
  { code: 'ar-SA', label: 'Arabic (العربية)' },
  { code: 'pt-BR', label: 'Portuguese (Português)' },
  { code: 'ko-KR', label: 'Korean (한국어)' },
];

export const TranslateView: React.FC<TranslateViewProps> = ({ onSendToChat, onNotify }) => {
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('hi-IN');
  const [sourceText, setSourceText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [phonetic, setPhonetic] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTranslate = async () => {
    if (!sourceText.trim() || loading) return;
    setLoading(true);
    try {
      const res = await translateText(sourceText, sourceLang, targetLang);
      setTranslatedText(res.translatedText || '');
      setPhonetic(res.phonetic || '');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Translation failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSwap = () => {
    if (sourceLang === 'auto') return;
    const prevSource = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prevSource);
    setSourceText(translatedText);
    setTranslatedText(sourceText);
  };

  const handleSpeak = () => {
    if (!translatedText || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(translatedText);
    utter.lang = targetLang;
    window.speechSynthesis.speak(utter);
  };

  const handleCopy = async () => {
    if (!translatedText) return;
    await navigator.clipboard.writeText(translatedText);
    onNotify('Translation copied.', 'success');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[var(--bg-canvas)]">
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Language Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-muted)]">From</span>
            <select
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            >
              <option value="auto">Auto-Detect</option>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            disabled={sourceLang === 'auto'}
            className="p-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            title="Swap languages"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-muted)]">To</span>
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Panes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <textarea
              rows={9}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Enter text in any language..."
              className="w-full p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] resize-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={loading || !sourceText.trim()}
                onClick={handleTranslate}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 cursor-pointer"
              >
                {loading ? 'Translating...' : 'Translate'}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex-1 min-h-[212px] p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
              <div className="text-sm text-[var(--text-primary)] whitespace-pre-wrap">
                {translatedText || (
                  <span className="text-[var(--text-muted)]">Translation output will appear here.</span>
                )}
              </div>
              {phonetic && (
                <div className="pt-2 border-t border-[var(--border-subtle)] text-xs font-mono text-[var(--text-muted)]">
                  Pronunciation: {phonetic}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={!translatedText}
                onClick={handleSpeak}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Listen
              </button>
              <button
                type="button"
                disabled={!translatedText}
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
              <button
                type="button"
                disabled={!translatedText}
                onClick={() => onSendToChat(`Explain or refine this translation:\n\n${translatedText}`)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Send to Chat
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
