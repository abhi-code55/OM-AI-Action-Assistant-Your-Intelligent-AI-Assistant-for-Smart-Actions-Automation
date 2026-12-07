import type {
  AssistantMode,
  GeminiModelId,
  TaskItem,
  TaskPriority,
  TaskStage,
} from '../types';

export interface HealthResponse {
  status: string;
  brand: string;
  tagline: string;
  geminiConfigured: boolean;
  defaultModel: string;
  taskCount: number;
  timestamp: string;
}

export interface ChatRequestPayload {
  prompt: string;
  mode: AssistantMode;
  model: GeminiModelId;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  systemPrompt?: string;
  memoryFacts?: string[];
  language?: string;
  voiceMode?: boolean;
  attachmentsContext?: string;
  images?: Array<{ mimeType: string; data: string }>;
}

export interface ChatResponsePayload {
  success: boolean;
  text?: string;
  modelUsed?: string;
  mode?: string;
  error?: string;
  code?: string;
}

export interface MetricsResponse {
  total_tasks: number;
  completion_rate: number;
  velocity_score: number;
  distribution: Record<TaskStage, number>;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`Health check failed (${res.status})`);
  return res.json();
}

export async function sendChatMessage(
  payload: ChatRequestPayload,
  signal?: AbortSignal
): Promise<ChatResponsePayload> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Server error (${res.status})`);
  }
  return data;
}

export async function translateText(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<{ translatedText: string; phonetic: string; detectedSource: string }> {
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, sourceLang, targetLang }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Translation failed (${res.status})`);
  }
  return data;
}

export async function generateThoughtGraph(topic: string): Promise<{
  nodes: Array<{ id: string; label: string; category: string; description: string }>;
  edges: Array<{ from: string; to: string }>;
}> {
  const res = await fetch('/api/thought-graph', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Thought graph generation failed (${res.status})`);
  }
  return data;
}

export async function assistCode(
  code: string,
  language: string,
  action: 'debug' | 'refactor' | 'explain' | 'simulate'
): Promise<string> {
  const res = await fetch('/api/code/assist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, language, action }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Code assistance failed (${res.status})`);
  }
  return data.result || '';
}

export async function fetchTasks(): Promise<TaskItem[]> {
  const res = await fetch('/api/tasks');
  if (!res.ok) throw new Error('Failed to load tasks');
  const data = await res.json();
  return Array.isArray(data.tasks) ? data.tasks : [];
}

export async function createTask(input: {
  title: string;
  desc?: string;
  stage?: TaskStage;
  priority?: TaskPriority;
  estimate?: string;
}): Promise<TaskItem> {
  const res = await fetch('/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to create task');
  return data.task;
}

export async function updateTask(
  id: string,
  updates: Partial<Pick<TaskItem, 'title' | 'desc' | 'stage' | 'priority' | 'estimate'>>
): Promise<TaskItem> {
  const res = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to update task');
  return data.task;
}

export async function deleteTask(id: string): Promise<void> {
  const res = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete task');
  }
}

export async function decomposeGoal(goal: string): Promise<TaskItem[]> {
  const res = await fetch('/api/tasks/decompose', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ goal }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to decompose goal');
  return Array.isArray(data.tasks) ? data.tasks : [];
}

export async function fetchMetrics(): Promise<MetricsResponse> {
  const res = await fetch('/api/metrics');
  if (!res.ok) throw new Error('Failed to load metrics');
  return res.json();
}
