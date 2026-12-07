export type AppTheme = 'dark' | 'light' | 'cyber';

export type WorkspaceView =
  | 'chat'
  | 'tasks'
  | 'notebooks'
  | 'coding'
  | 'studio3d'
  | 'voice'
  | 'thoughtmap'
  | 'translate'
  | 'files'
  | 'terminal'
  | 'settings';

export type AssistantMode =
  | 'general'
  | 'coding'
  | 'data'
  | 'research'
  | 'writing'
  | 'project'
  | 'career'
  | 'study';

export type GeminiModelId = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export type TaskStage = 'think' | 'plan' | 'act' | 'achieve';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface TaskItem {
  id: string;
  title: string;
  desc: string;
  stage: TaskStage;
  priority: TaskPriority;
  estimate: string;
  createdAt: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  type: 'image' | 'file';
  mimeType: string;
  size: number;
  base64Data?: string;
  textContent?: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  mode?: AssistantMode;
  modelUsed?: string;
  attachments?: ChatAttachment[];
  error?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  pinned: boolean;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface NotebookItem {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface StoredFileItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  content: string;
  previewUrl?: string;
  uploadedAt: string;
}

export interface DiagnosticLog {
  id: string;
  timestamp: string;
  source: 'API' | 'Voice' | 'Sandbox' | '3D' | 'System';
  severity: 'info' | 'warning' | 'error';
  message: string;
}

export interface UserPreferences {
  theme: AppTheme;
  mode: AssistantMode;
  model: GeminiModelId;
  language: string;
  voiceGender: 'male' | 'female';
  voicePersona: string;
  voiceSpeed: number;
  autoSpeak: boolean;
  enterToSend: boolean;
  autoScroll: boolean;
  systemPrompt: string;
  memoryEnabled: boolean;
  memoryFacts: string[];
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}
