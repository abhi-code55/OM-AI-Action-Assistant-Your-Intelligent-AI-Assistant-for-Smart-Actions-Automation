import React, { useState } from 'react';
import { fetchHealth, sendChatMessage } from '../services/api';
import type { AssistantMode, UserPreferences, WorkspaceView } from '../types';

interface TerminalViewProps {
  prefs: UserPreferences;
  onUpdatePrefs: (updates: Partial<UserPreferences>) => void;
  onSwitchView: (view: WorkspaceView) => void;
  onNewChat: () => void;
}

interface LogLine {
  id: string;
  kind: 'input' | 'output' | 'error';
  text: string;
}

export const TerminalView: React.FC<TerminalViewProps> = ({
  prefs,
  onUpdatePrefs,
  onSwitchView,
  onNewChat,
}) => {
  const [command, setCommand] = useState('');
  const [running, setRunning] = useState(false);
  const [lines, setLines] = useState<LogLine[]>([
    {
      id: 'init-1',
      kind: 'output',
      text: 'OM Command Shell ready. Type "help" for available commands.',
    },
  ]);

  const append = (kind: LogLine['kind'], text: string) => {
    setLines((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, kind, text }]);
  };

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = command.trim();
    if (!raw || running) return;
    setCommand('');
    append('input', `$ ${raw}`);

    const [cmd, ...rest] = raw.split(/\s+/);
    const arg = rest.join(' ');
    const lower = cmd.toLowerCase();

    if (lower === 'help') {
      append(
        'output',
        [
          'Available commands:',
          '  help                 Show this command reference',
          '  status               Check backend API and Gemini readiness',
          '  new                  Start a new chat thread',
          '  mode <name>          Switch mode (general, coding, data, research, writing, project, career, study)',
          '  studio <view>        Open studio (chat, tasks, notebooks, coding, studio3d, voice, thoughtmap, translate, files)',
          '  ask <prompt>         Query OM directly from the terminal',
          '  clear                Clear terminal output',
        ].join('\n')
      );
      return;
    }

    if (lower === 'clear') {
      setLines([]);
      return;
    }

    if (lower === 'new') {
      onNewChat();
      append('output', 'Started a new chat conversation.');
      return;
    }

    if (lower === 'mode') {
      const valid: AssistantMode[] = [
        'general',
        'coding',
        'data',
        'research',
        'writing',
        'project',
        'career',
        'study',
      ];
      if (valid.includes(arg as AssistantMode)) {
        onUpdatePrefs({ mode: arg as AssistantMode });
        append('output', `Switched assistant mode to "${arg}".`);
      } else {
        append('error', `Invalid mode. Valid options: ${valid.join(', ')}`);
      }
      return;
    }

    if (lower === 'studio') {
      const valid: WorkspaceView[] = [
        'chat',
        'tasks',
        'notebooks',
        'coding',
        'studio3d',
        'voice',
        'thoughtmap',
        'translate',
        'files',
      ];
      if (valid.includes(arg as WorkspaceView)) {
        onSwitchView(arg as WorkspaceView);
      } else {
        append('error', `Unknown studio. Valid options: ${valid.join(', ')}`);
      }
      return;
    }

    if (lower === 'status') {
      setRunning(true);
      try {
        const health = await fetchHealth();
        append(
          'output',
          `Status: ${health.status} | Model: ${health.defaultModel} | Gemini Key Configured: ${health.geminiConfigured} | Tasks: ${health.taskCount}`
        );
      } catch (err) {
        append('error', err instanceof Error ? err.message : 'Status check failed');
      } finally {
        setRunning(false);
      }
      return;
    }

    if (lower === 'ask') {
      if (!arg) {
        append('error', 'Usage: ask <your question>');
        return;
      }
      setRunning(true);
      try {
        const res = await sendChatMessage({
          prompt: arg,
          mode: prefs.mode,
          model: prefs.model,
          history: [],
        });
        append('output', res.text || 'No output.');
      } catch (err) {
        append('error', err instanceof Error ? err.message : 'Query failed');
      } finally {
        setRunning(false);
      }
      return;
    }

    append('error', `Unknown command "${cmd}". Type "help" for commands.`);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 p-4 sm:p-6 bg-[#060913] text-slate-100">
      <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col min-h-0 rounded-xl border border-emerald-500/30 bg-[#020617] overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-900/90 border-b border-emerald-500/20 text-xs font-mono text-emerald-400">
          OM Command CLI
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-xs leading-relaxed">
          {lines.map((line) => (
            <pre
              key={line.id}
              className={`m-0 whitespace-pre-wrap ${
                line.kind === 'input'
                  ? 'text-cyan-300 font-semibold'
                  : line.kind === 'error'
                  ? 'text-rose-400'
                  : 'text-emerald-300'
              }`}
            >
              {line.text}
            </pre>
          ))}
          {running && <div className="text-slate-400">Running...</div>}
        </div>
        <form
          onSubmit={handleRun}
          className="flex items-center gap-2 px-4 py-3 bg-slate-950 border-t border-emerald-500/20"
        >
          <span className="font-mono text-xs text-emerald-400 font-semibold">om:~$</span>
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Type help, status, mode coding, studio studio3d, ask ..."
            className="flex-1 bg-transparent border-0 outline-none font-mono text-xs text-slate-100 placeholder:text-slate-600"
            autoFocus
          />
        </form>
      </div>
    </div>
  );
};
