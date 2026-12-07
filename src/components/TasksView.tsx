import React, { useEffect, useState } from 'react';
import { ArrowRight, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  createTask,
  decomposeGoal,
  deleteTask,
  fetchMetrics,
  fetchTasks,
  updateTask,
  type MetricsResponse,
} from '../services/api';
import type { TaskItem, TaskPriority, TaskStage } from '../types';

interface TasksViewProps {
  onNotify: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const STAGES: Array<{ id: TaskStage; label: string; hint: string }> = [
  { id: 'think', label: '01. Think', hint: 'Scope & define' },
  { id: 'plan', label: '02. Plan', hint: 'Milestones & specs' },
  { id: 'act', label: '03. Act', hint: 'Active execution' },
  { id: 'achieve', label: '04. Achieve', hint: 'Verified & done' },
];

export const TasksView: React.FC<TasksViewProps> = ({ onNotify }) => {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [goalInput, setGoalInput] = useState('');
  const [decomposing, setDecomposing] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newStage, setNewStage] = useState<TaskStage>('think');
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');

  const refresh = async () => {
    try {
      const [t, m] = await Promise.all([fetchTasks(), fetchMetrics()]);
      setTasks(t);
      setMetrics(m);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load tasks', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleDecompose = async (e: React.FormEvent) => {
    e.preventDefault();
    const goal = goalInput.trim();
    if (!goal || decomposing) return;
    setDecomposing(true);
    try {
      const created = await decomposeGoal(goal);
      setGoalInput('');
      await refresh();
      onNotify(`Generated ${created.length} structured tasks for your goal.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not decompose goal', 'error');
    } finally {
      setDecomposing(false);
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      await createTask({ title: newTitle.trim(), stage: newStage, priority: newPriority });
      setNewTitle('');
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add task', 'error');
    }
  };

  const handleAdvance = async (task: TaskItem) => {
    const order: TaskStage[] = ['think', 'plan', 'act', 'achieve'];
    const nextIdx = (order.indexOf(task.stage) + 1) % order.length;
    try {
      await updateTask(task.id, { stage: order[nextIdx] });
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update task', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteTask(id);
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete task', 'error');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[var(--bg-canvas)]">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Metrics Strip (computed strictly from persisted tasks) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="text-xs text-[var(--text-muted)]">Total Tasks</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
              {metrics?.total_tasks ?? tasks.length}
            </div>
          </div>
          <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="text-xs text-[var(--text-muted)]">Completion Rate</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-500">
              {metrics?.completion_rate ?? 0}%
            </div>
          </div>
          <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="text-xs text-[var(--text-muted)]">In Execution</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[var(--accent-primary)]">
              {metrics?.distribution.act ?? 0}
            </div>
          </div>
          <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="text-xs text-[var(--text-muted)]">Velocity Points</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
              {metrics?.velocity_score ?? 0}
            </div>
          </div>
        </div>

        {/* AI Goal Decomposer & Quick Add */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form
            onSubmit={handleDecompose}
            className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5"
          >
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Deconstruct an Objective into Actionable Tasks
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder="e.g. Launch a personal portfolio with CI/CD..."
                className="flex-1 px-3 py-2 rounded-lg text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                disabled={decomposing || !goalInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                {decomposing ? 'Planning...' : 'Deconstruct'}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleAddManual}
            className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5"
          >
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Add Individual Task
            </label>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Task title..."
                className="flex-1 min-w-[160px] px-3 py-2 rounded-lg text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <select
                value={newStage}
                onChange={(e) => setNewStage(e.target.value as TaskStage)}
                className="px-2.5 py-2 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              >
                <option value="think">Think</option>
                <option value="plan">Plan</option>
                <option value="act">Act</option>
                <option value="achieve">Achieve</option>
              </select>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                className="px-2.5 py-2 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              <button
                type="submit"
                disabled={!newTitle.trim()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
          </form>
        </div>

        {/* 4-Stage Kanban Board */}
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">Loading tasks...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {STAGES.map((stage) => {
              const stageTasks = tasks.filter((t) => t.stage === stage.id);
              return (
                <div
                  key={stage.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 flex flex-col gap-3 min-h-[280px]"
                >
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
                    <div>
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        {stage.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">{stage.hint}</div>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                      {stageTasks.length}
                    </span>
                  </div>

                  {stageTasks.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-xs text-[var(--text-muted)] text-center px-2">
                      No tasks in {stage.label.split(' ')[1]}.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {stageTasks.map((task) => (
                        <div
                          key={task.id}
                          className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2"
                        >
                          <div className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                            {task.title}
                          </div>
                          {task.desc && (
                            <p className="text-xs text-[var(--text-muted)] m-0 leading-relaxed">
                              {task.desc}
                            </p>
                          )}
                          <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)]">
                            <span className="font-mono">
                              {task.priority} · {task.estimate}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleAdvance(task)}
                                className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline cursor-pointer"
                                title="Move to next stage"
                              >
                                Next
                                <ArrowRight className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(task.id)}
                                className="p-1 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                                title="Delete task"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
