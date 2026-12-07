import React, { useState } from 'react';
import { Bug, Copy, Download, Play, Sparkles } from 'lucide-react';
import { assistCode } from '../services/api';

interface CodingStudioViewProps {
  onRunInSandbox: (code: string, language: string) => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const STARTERS: Record<string, string> = {
  html: `<div style="font-family: system-ui; padding: 24px; max-width: 420px; margin: auto; border: 1px solid #cbd5e1; border-radius: 12px;">
  <h2 style="margin-top: 0;">Interactive Counter</h2>
  <p>Count: <strong id="count">0</strong></p>
  <button id="inc" style="padding: 8px 16px; border-radius: 8px; border: 0; background: #0284c7; color: #fff; cursor: pointer;">Increment</button>
</div>
<script>
  let count = 0;
  document.getElementById('inc').addEventListener('click', () => {
    count++;
    document.getElementById('count').textContent = count;
    console.log('Counter updated:', count);
  });
</script>`,
  javascript: `function fibonacci(n) {
  const seq = [0, 1];
  for (let i = 2; i < n; i++) {
    seq.push(seq[i - 1] + seq[i - 2]);
  }
  return seq.slice(0, n);
}

console.log('First 10 Fibonacci numbers:', fibonacci(10));`,
  python: `def binary_search(arr, target):
    left, right = 0, len(arr) - 1
    while left <= right:
        mid = (left + right) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1

nums = [2, 5, 8, 12, 16, 23, 38, 56]
print("Index of 23:", binary_search(nums, 23))`,
  typescript: `interface TaskSummary {
  stage: 'think' | 'plan' | 'act' | 'achieve';
  count: number;
}

function totalTasks(items: TaskSummary[]): number {
  return items.reduce((sum, item) => sum + item.count, 0);
}

console.log(totalTasks([{ stage: 'think', count: 2 }, { stage: 'achieve', count: 4 }]));`,
  sql: `SELECT
  department,
  COUNT(*) AS headcount,
  ROUND(AVG(salary), 2) AS avg_salary
FROM employees
WHERE active = true
GROUP BY department
ORDER BY avg_salary DESC;`,
};

export const CodingStudioView: React.FC<CodingStudioViewProps> = ({
  onRunInSandbox,
  onNotify,
}) => {
  const [language, setLanguage] = useState<string>('html');
  const [code, setCode] = useState<string>(STARTERS.html);
  const [output, setOutput] = useState<string>('Ready to run or analyze code.');
  const [busy, setBusy] = useState(false);

  const handleLanguageChange = (nextLang: string) => {
    setLanguage(nextLang);
    setCode(STARTERS[nextLang] || '');
    setOutput('Loaded starter template.');
  };

  const handleAssist = async (action: 'debug' | 'refactor' | 'explain') => {
    if (!code.trim() || busy) return;
    setBusy(true);
    setOutput(`Running ${action} analysis...`);
    try {
      const res = await assistCode(code, language, action);
      setOutput(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Analysis failed';
      setOutput(msg);
      onNotify(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      onNotify('Code copied to clipboard.', 'success');
    } catch {
      // ignore
    }
  };

  const handleDownload = () => {
    const extMap: Record<string, string> = {
      html: 'html',
      javascript: 'js',
      python: 'py',
      typescript: 'ts',
      sql: 'sql',
    };
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `om-studio.${extMap[language] || 'txt'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 p-4 sm:p-6 bg-[var(--bg-canvas)]">
      <div className="max-w-6xl w-full mx-auto flex-1 flex flex-col min-h-0 gap-3">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            >
              <option value="html">HTML / CSS / JS</option>
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="typescript">TypeScript</option>
              <option value="sql">SQL</option>
            </select>
            <button
              type="button"
              onClick={() => onRunInSandbox(code, language)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Run / Preview
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAssist('debug')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40 cursor-pointer"
            >
              <Bug className="w-3.5 h-3.5" />
              Debug
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAssist('refactor')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Refactor
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
          </div>
        </div>

        {/* Editor & Diagnostics Split */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[360px]">
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="w-full h-full min-h-[280px] p-4 rounded-xl bg-[#0b101b] border border-[var(--border-subtle)] font-mono text-[13px] leading-relaxed text-slate-100 focus:outline-none focus:border-[var(--accent-primary)] resize-none"
          />
          <div className="flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden min-h-[280px]">
            <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-muted)]">
              Diagnostics & Assistant Output
            </div>
            <pre className="flex-1 p-4 m-0 overflow-y-auto font-mono text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
              {output}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
