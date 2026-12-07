import type {
  Conversation,
  NotebookItem,
  StoredFileItem,
  UserPreferences,
} from '../types';

const KEYS = {
  CONVERSATIONS: 'om_conversations_v4',
  ACTIVE_CHAT_ID: 'om_active_chat_id_v4',
  NOTEBOOKS: 'om_notebooks_v4',
  FILES: 'om_files_v4',
  PREFS: 'om_prefs_v4',
};

export const DEFAULT_PREFS: UserPreferences = {
  theme: 'dark',
  mode: 'general',
  model: 'gemini-4-hydrogen',
  language: 'en-US',
  voiceGender: 'male',
  voicePersona: 'jarvis',
  voiceSpeed: 1.0,
  autoSpeak: false,
  enterToSend: true,
  autoScroll: true,
  systemPrompt: '',
  memoryEnabled: true,
  memoryFacts: [],
};

export function loadPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(KEYS.PREFS);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: UserPreferences): void {
  try {
    localStorage.setItem(KEYS.PREFS, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(KEYS.CONVERSATIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveConversations(items: Conversation[]): void {
  try {
    // Strip heavy base64 data before saving to localStorage to prevent quota overflow
    const lightweight = items.map((conv) => ({
      ...conv,
      messages: conv.messages.map((m) => ({
        ...m,
        attachments: m.attachments?.map((a) => ({
          id: a.id,
          name: a.name,
          type: a.type,
          mimeType: a.mimeType,
          size: a.size,
          textContent: a.textContent?.slice(0, 2000),
        })),
      })),
    }));
    localStorage.setItem(KEYS.CONVERSATIONS, JSON.stringify(lightweight));
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveChatId(): string | null {
  try {
    return localStorage.getItem(KEYS.ACTIVE_CHAT_ID);
  } catch {
    return null;
  }
}

export function saveActiveChatId(id: string | null): void {
  try {
    if (id) localStorage.setItem(KEYS.ACTIVE_CHAT_ID, id);
    else localStorage.removeItem(KEYS.ACTIVE_CHAT_ID);
  } catch {
    // ignore
  }
}

export function loadNotebooks(): NotebookItem[] {
  try {
    const raw = localStorage.getItem(KEYS.NOTEBOOKS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'nb-default',
      title: 'Project Blueprints',
      content:
        '# Project Blueprints\n\n## Objectives\n- Define core architecture and milestones\n- Break complex deliverables into Think, Plan, Act, Achieve tasks\n',
      updatedAt: new Date().toISOString(),
    },
  ];
}

export function saveNotebooks(notebooks: NotebookItem[]): void {
  try {
    localStorage.setItem(KEYS.NOTEBOOKS, JSON.stringify(notebooks));
  } catch {
    // ignore
  }
}

export function loadFiles(): StoredFileItem[] {
  try {
    const raw = localStorage.getItem(KEYS.FILES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFiles(files: StoredFileItem[]): void {
  try {
    localStorage.setItem(KEYS.FILES, JSON.stringify(files.slice(0, 20)));
  } catch {
    // ignore
  }
}
