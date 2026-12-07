import React, { useEffect, useMemo, useState } from 'react';
import { Play, RotateCcw, Trash2, X } from 'lucide-react';
import { assistCode } from '../services/api';

interface CodeSandboxModalProps {
  open: boolean;
  code: string;
  language: string;
  onClose: () => void;
}

export const CodeSandboxModal: React.FC<CodeSandboxModalProps> = ({
  open,
  code,
  language,
  onClose,
}) => {
  const [logs, setLogs] = useState<string[]>([]);
  const [runKey, setRunKey] = useState(0);
  const [aiTrace, setAiTrace] = useState<string>('');
  const [loadingTrace, setLoadingTrace] = useState(false);

  const normalizedLang = language.toLowerCase();
  const isWebCode = ['html', 'javascript', 'js', 'svg'].includes(normalizedLang);

  useEffect(() => {
    if (!open) return;
    setLogs([]);
    setAiTrace('');

    if (!isWebCode) {
      setLoadingTrace(true);
      assistCode(code, language, 'simulate')
        .then((res) => setAiTrace(res))
        .catch((err) => setAiTrace(`Simulation error: ${err instanceof Error ? err.message : String(err)}`))
        .finally(() => setLoadingTrace(false));
    }
  }, [open, code, language, isWebCode]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data && event.data.__omSandboxLog) {
        setLogs((prev) => [...prev, String(event.data.__omSandboxLog)]);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const srcDoc = useMemo(() => {
    if (!isWebCode) return '';
    const bridge = `<script>
      (function() {
        var send = function(prefix, args) {
          try {
            var msg = Array.prototype.slice.call(args).map(function(a) {
              return typeof a === 'object' ? JSON.stringify(a) : String(a);
            }).join(' ');
            window.parent.postMessage({ __omSandboxLog: prefix + msg }, '*');
          } catch(e) {}
        };
        var origLog = console.log;
        var origErr = console.error;
        var origWarn = console.warn;
        console.log = function() { send('', arguments); origLog.apply(console, arguments); };
        console.warn = function() { send('[warn] ', arguments); origWarn.apply(console, arguments); };
        console.error = function() { send('[error] ', arguments); origErr.apply(console, arguments); };
        window.onerror = function(msg, src, line) { send('[runtime error] ', [msg + ' (line ' + line + ')']); };
      })();
    <\/script>`;

    if (normalizedLang === 'html' || normalizedLang === 'svg') {
      return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,sans-serif;padding:16px;margin:0;background:#fff;color:#0f172a;}</style>${bridge}</head><body>${code}</body></html>`;
    }

    return `<!doctype html><html><head><meta charset="utf-8">${bridge}</head><body style="font-family:monospace;padding:16px;background:#0f172a;color:#e2e8f0;"><div id="app">Executed JavaScript snippet. Check console output below.</div><script>try{${code}}catch(e){console.error(e.message);}<\/script></body></html>`;
  }, [code, isWebCode, normalizedLang]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-4xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          <div className="flex items-center gap-2">
            <Play className="w-4 h-4 text-[var(--accent-primary)]" />
            <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
              Code Sandbox Preview · {language}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {isWebCode && (
              <button
                type="button"
                onClick={() => {
                  setLogs([]);
                  setRunKey((k) => k + 1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Re-run
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Close sandbox"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isWebCode ? (
          <div className="flex-1 flex flex-col min-h-[380px]">
            <iframe
              key={runKey}
              title="OM Code Sandbox"
              sandbox="allow-scripts"
              srcDoc={srcDoc}
              className="w-full flex-1 bg-white border-0 min-h-[260px]"
            />
            <div className="border-t border-[var(--border-subtle)] bg-[#0b101b] text-slate-200">
              <div className="flex items-center justify-between px-3 py-1.5 bg-[#131b2c] text-xs text-slate-400">
                <span>Console Output</span>
                <button
                  type="button"
                  onClick={() => setLogs([])}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              </div>
              <pre className="p-3 m-0 max-h-36 overflow-y-auto text-xs font-mono text-emerald-300 whitespace-pre-wrap">
                {logs.length > 0 ? logs.join('\n') : '> No console output emitted.'}
              </pre>
            </div>
          </div>
        ) : (
          <div className="p-4 overflow-y-auto space-y-3">
            <p className="text-xs text-[var(--text-muted)] m-0">
              Non-browser runtime ({language}) analyzed safely via server simulation trace:
            </p>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[#0b101b] p-4 font-mono text-xs text-slate-100 whitespace-pre-wrap min-h-[180px]">
              {loadingTrace ? 'Simulating execution trace...' : aiTrace}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
