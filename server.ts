import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const TASKS_FILE = path.resolve(DATA_DIR, 'tasks.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(TASKS_FILE)) {
  fs.writeFileSync(TASKS_FILE, JSON.stringify([], null, 2), 'utf-8');
}

type TaskStage = 'think' | 'plan' | 'act' | 'achieve';
type TaskPriority = 'low' | 'medium' | 'high';

interface TaskRecord {
  id: string;
  title: string;
  desc: string;
  stage: TaskStage;
  priority: TaskPriority;
  estimate: string;
  createdAt: string;
}

const VALID_STAGES: ReadonlyArray<TaskStage> = ['think', 'plan', 'act', 'achieve'];
const VALID_PRIORITIES: ReadonlyArray<TaskPriority> = ['low', 'medium', 'high'];

function readTasks(): TaskRecord[] {
  try {
    const raw = fs.readFileSync(TASKS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeTasks(tasks: TaskRecord[]): void {
  fs.writeFileSync(TASKS_FILE, JSON.stringify(tasks, null, 2), 'utf-8');
}

function getGenAI(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeErrorMessage(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown server error');
  const redacted = raw
    .replace(/AIzaSy[A-Za-z0-9_-]{16,}/g, '[REDACTED]')
    .replace(/sk-[A-Za-z0-9_-]{12,}/g, '[REDACTED]');

  if (redacted === 'MISSING_API_KEY') {
    return {
      status: 503,
      code: 'MISSING_API_KEY',
      message: 'GEMINI_API_KEY is not configured in the environment Secrets panel.',
    };
  }
  if (redacted.includes('403') || redacted.includes('PERMISSION_DENIED') || redacted.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'Gemini API key was rejected. Verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (redacted.includes('429') || redacted.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Rate limit or quota reached on the Gemini API. Please wait a moment and retry.',
    };
  }
  if (redacted.includes('404') || redacted.includes('NOT_FOUND')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'Requested Gemini model was not found or is unavailable.',
    };
  }
  return {
    status: 500,
    code: 'UPSTREAM_ERROR',
    message: redacted.slice(0, 320),
  };
}

const ALLOWED_MODELS: Record<string, string> = {
  'gemini-4-hydrogen': 'gemini-4-hydrogen',
  'gemini-3.1-flash-lite': 'gemini-3.1-flash-lite',
  'hydrogen': 'gemini-4-hydrogen',
  'flash-lite': 'gemini-3.1-flash-lite',
};

function resolveModel(requested?: string): string {
  if (requested && ALLOWED_MODELS[requested]) {
    return ALLOWED_MODELS[requested];
  }
  return 'gemini-4-hydrogen';
}

const MODE_PROMPTS: Record<string, string> = {
  general:
    'You are OM, an intelligent, concise, and practical AI Action Assistant ("Think. Plan. Act. Achieve."). Respond directly with clear Markdown structure, actionable guidance, and complete working code when asked.',
  coding:
    'You are OM in Coding & Architecture mode. Write clean, modular, type-safe, production-ready code with clear fenced blocks, edge-case handling, and verification steps.',
  data:
    'You are OM in Data Analyst mode. Inspect datasets, compute exact statistical breakdowns, surface anomalies, and present clear Markdown tables and chart recommendations.',
  research:
    'You are OM in Deep Research mode. Provide structured comparative analyses, trade-off matrices, first-principles reasoning, and concrete citations or verification criteria.',
  writing:
    'You are OM in Professional Writing mode. Produce crisp, well-structured documents, executive briefs, emails, or specifications tailored to the user’s audience.',
  project:
    'You are OM in Project Architect mode. Break ambitious objectives into clear Think, Plan, Act, and Achieve milestones with architecture notes, file trees, and realistic dependencies.',
  career:
    'You are OM in Career & Interview Coach mode. Provide targeted STAR-method interview practice, resume improvements, and constructive technical feedback.',
  study:
    'You are OM in Study & Tutoring mode. Explain complex concepts from first principles using clear mental models, worked examples, and quick self-check questions.',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    const key = (process.env.GEMINI_API_KEY || '').trim();
    const configured = Boolean(key && key !== 'MY_GEMINI_API_KEY');
    const tasks = readTasks();
    res.json({
      status: 'healthy',
      brand: 'OM AI Action Assistant',
      tagline: 'Think. Plan. Act. Achieve.',
      geminiConfigured: configured,
      defaultModel: 'gemini-4-hydrogen',
      taskCount: tasks.length,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const body = req.body || {};
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      const mode = typeof body.mode === 'string' && MODE_PROMPTS[body.mode] ? body.mode : 'general';
      const model = resolveModel(typeof body.model === 'string' ? body.model : undefined);
      const customSystem = typeof body.systemPrompt === 'string' ? body.systemPrompt.trim() : '';
      const memory = Array.isArray(body.memoryFacts)
        ? body.memoryFacts.filter((x: unknown) => typeof x === 'string' && x.trim()).slice(0, 12)
        : [];
      const language = typeof body.language === 'string' ? body.language.trim() : '';
      const voiceMode = Boolean(body.voiceMode);
      const attachmentsContext =
        typeof body.attachmentsContext === 'string' ? body.attachmentsContext.trim() : '';
      const images = Array.isArray(body.images) ? body.images.slice(0, 4) : [];
      const history = Array.isArray(body.history) ? body.history.slice(-10) : [];

      if (!prompt && images.length === 0 && !attachmentsContext) {
        res.status(400).json({ error: 'Please enter a message or attach a file/image.', code: 'EMPTY_PROMPT' });
        return;
      }

      const ai = getGenAI();

      const sysParts: string[] = [MODE_PROMPTS[mode]];
      if (customSystem) {
        sysParts.push(`User Custom Instructions:\n${customSystem}`);
      }
      if (memory.length > 0) {
        sysParts.push(`Remembered User Preferences:\n- ${memory.join('\n- ')}`);
      }
      if (language && language !== 'en-US') {
        sysParts.push(`Preferred response language/locale: ${language}.`);
      }
      sysParts.push(
        'Direct Response Guidelines:\n' +
          '1. Answer immediately and completely without meta-commentary or filler.\n' +
          '2. Format code with explicit language tags in fenced blocks.\n' +
          '3. Reply in the user’s language (English, Hindi, Hinglish, or selected locale).'
      );
      if (voiceMode) {
        sysParts.push(
          'VOICE CONVERSATION MODE: Respond in 1 to 3 concise, natural spoken sentences (under 55 words), plain prose without Markdown symbols or long lists unless explicitly asked.'
        );
      }

      const systemInstruction = sysParts.join('\n\n');

      const formattedHistory = history
        .filter((h: unknown): h is { role: string; text: string } => {
          return Boolean(
            h &&
              typeof h === 'object' &&
              typeof (h as { text?: unknown }).text === 'string' &&
              (h as { text: string }).text.trim()
          );
        })
        .map((h: { role: string; text: string }) => ({
          role: h.role === 'assistant' || h.role === 'model' ? 'model' : 'user',
          parts: [{ text: h.text.trim() }],
        }));

      const currentParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      for (const img of images) {
        if (img && typeof img.data === 'string' && img.data.length > 0) {
          const mimeType =
            typeof img.mimeType === 'string' && img.mimeType.startsWith('image/')
              ? img.mimeType
              : 'image/png';
          currentParts.push({
            inlineData: {
              mimeType,
              data: img.data,
            },
          });
        }
      }

      const combinedPrompt = [prompt, attachmentsContext ? `\n\nAttached Context:\n${attachmentsContext}` : '']
        .filter(Boolean)
        .join('');

      currentParts.push({ text: combinedPrompt || 'Analyze the attached image.' });

      const contents = [...formattedHistory, { role: 'user', parts: currentParts }];

      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
        },
      });

      const text = (response.text || '').trim();
      if (!text) {
        res.status(502).json({
          error: 'The model returned an empty response. Please try rephrasing your prompt.',
          code: 'EMPTY_MODEL_RESPONSE',
        });
        return;
      }

      res.json({
        success: true,
        text,
        modelUsed: model,
        mode,
      });
    } catch (err) {
      const info = sanitizeErrorMessage(err);
      res.status(info.status).json({ success: false, error: info.message, code: info.code });
    }
  });

  app.post('/api/translate', async (req, res) => {
    try {
      const { text, sourceLang, targetLang } = req.body || {};
      if (typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Text to translate is required.' });
        return;
      }
      const ai = getGenAI();
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Translate the following text from ${sourceLang || 'auto-detect'} to ${targetLang || 'hi-IN'}.\n\nText:\n${text.trim()}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translatedText: { type: Type.STRING, description: 'The accurate translation.' },
              phonetic: {
                type: Type.STRING,
                description: 'Latin phonetic pronunciation guide if helpful, otherwise empty string.',
              },
              detectedSource: { type: Type.STRING, description: 'Detected source language name.' },
            },
            required: ['translatedText', 'phonetic', 'detectedSource'],
          },
        },
      });
      const parsed = JSON.parse(response.text || '{}');
      res.json({ success: true, ...parsed });
    } catch (err) {
      const info = sanitizeErrorMessage(err);
      res.status(info.status).json({ success: false, error: info.message, code: info.code });
    }
  });

  app.post('/api/thought-graph', async (req, res) => {
    try {
      const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
      if (!topic) {
        res.status(400).json({ error: 'Topic is required to generate a thought map.' });
        return;
      }
      const ai = getGenAI();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a structured 6-to-8 node conceptual architecture / mind map for: "${topic}". Keep node labels concise (2-4 words) and descriptions 1 sentence.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              nodes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                    category: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                  required: ['id', 'label', 'category', 'description'],
                },
              },
              edges: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    from: { type: Type.STRING },
                    to: { type: Type.STRING },
                  },
                  required: ['from', 'to'],
                },
              },
            },
            required: ['nodes', 'edges'],
          },
        },
      });
      const parsed = JSON.parse(response.text || '{}');
      res.json({ success: true, ...parsed });
    } catch (err) {
      const info = sanitizeErrorMessage(err);
      res.status(info.status).json({ success: false, error: info.message, code: info.code });
    }
  });

  app.post('/api/code/assist', async (req, res) => {
    try {
      const { code, language, action } = req.body || {};
      if (typeof code !== 'string' || !code.trim()) {
        res.status(400).json({ error: 'Code input cannot be empty.' });
        return;
      }
      const validAction = ['debug', 'refactor', 'explain', 'simulate'].includes(action)
        ? action
        : 'debug';
      const ai = getGenAI();
      const promptMap: Record<string, string> = {
        debug: `Find any syntax, type, or logical bugs in this ${language || 'code'} snippet and return the corrected code plus a concise bullet list of fixes:\n\n\`\`\`${language || ''}\n${code}\n\`\`\``,
        refactor: `Refactor this ${language || 'code'} snippet for clarity, modularity, and performance. Return the improved code in a fenced block and summarize improvements:\n\n\`\`\`${language || ''}\n${code}\n\`\`\``,
        explain: `Explain step by step what this ${language || 'code'} snippet does, its time/space complexity, and any edge cases:\n\n\`\`\`${language || ''}\n${code}\n\`\`\``,
        simulate: `Trace the execution of this ${language || 'code'} snippet and show the exact expected stdout/output and any runtime errors:\n\n\`\`\`${language || ''}\n${code}\n\`\`\``,
      };
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptMap[validAction],
      });
      res.json({ success: true, result: (response.text || '').trim() });
    } catch (err) {
      const info = sanitizeErrorMessage(err);
      res.status(info.status).json({ success: false, error: info.message, code: info.code });
    }
  });

  app.get('/api/tasks', (_req, res) => {
    res.json({ tasks: readTasks() });
  });

  app.post('/api/tasks', (req, res) => {
    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Task title is required.' });
      return;
    }
    const stage: TaskStage = VALID_STAGES.includes(body.stage) ? body.stage : 'think';
    const priority: TaskPriority = VALID_PRIORITIES.includes(body.priority) ? body.priority : 'medium';
    const newTask: TaskRecord = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.slice(0, 140),
      desc: typeof body.desc === 'string' ? body.desc.trim().slice(0, 400) : '',
      stage,
      priority,
      estimate: typeof body.estimate === 'string' && body.estimate.trim() ? body.estimate.trim().slice(0, 20) : '1d',
      createdAt: new Date().toISOString(),
    };
    const tasks = readTasks();
    tasks.unshift(newTask);
    writeTasks(tasks);
    res.status(201).json({ success: true, task: newTask });
  });

  app.patch('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    const body = req.body || {};
    const tasks = readTasks();
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const existing = tasks[idx];
    const updated: TaskRecord = {
      ...existing,
      title: typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 140) : existing.title,
      desc: typeof body.desc === 'string' ? body.desc.trim().slice(0, 400) : existing.desc,
      stage: VALID_STAGES.includes(body.stage) ? body.stage : existing.stage,
      priority: VALID_PRIORITIES.includes(body.priority) ? body.priority : existing.priority,
      estimate: typeof body.estimate === 'string' && body.estimate.trim() ? body.estimate.trim().slice(0, 20) : existing.estimate,
    };
    tasks[idx] = updated;
    writeTasks(tasks);
    res.json({ success: true, task: updated });
  });

  app.delete('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    const tasks = readTasks();
    const filtered = tasks.filter((t) => t.id !== id);
    if (filtered.length === tasks.length) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    writeTasks(filtered);
    res.json({ success: true, deleted: id });
  });

  app.post('/api/tasks/decompose', async (req, res) => {
    try {
      const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim() : '';
      if (!goal) {
        res.status(400).json({ error: 'Please provide a goal to decompose.' });
        return;
      }
      const ai = getGenAI();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Break down this objective into 4 concrete, sequential tasks mapped across the Think, Plan, Act, and Achieve stages: "${goal}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                desc: { type: Type.STRING },
                stage: { type: Type.STRING, description: 'One of: think, plan, act, achieve' },
                priority: { type: Type.STRING, description: 'One of: low, medium, high' },
                estimate: { type: Type.STRING, description: 'Short duration like 2h, 1d, 3d' },
              },
              required: ['title', 'desc', 'stage', 'priority', 'estimate'],
            },
          },
        },
      });
      const generated = JSON.parse(response.text || '[]');
      const existing = readTasks();
      const created: TaskRecord[] = [];
      for (const item of Array.isArray(generated) ? generated.slice(0, 6) : []) {
        const stage: TaskStage = VALID_STAGES.includes(item.stage) ? item.stage : 'think';
        const priority: TaskPriority = VALID_PRIORITIES.includes(item.priority) ? item.priority : 'medium';
        const task: TaskRecord = {
          id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: String(item.title || goal).slice(0, 140),
          desc: String(item.desc || '').slice(0, 400),
          stage,
          priority,
          estimate: String(item.estimate || '1d').slice(0, 20),
          createdAt: new Date().toISOString(),
        };
        created.push(task);
      }
      writeTasks([...created, ...existing]);
      res.status(201).json({ success: true, tasks: created });
    } catch (err) {
      const info = sanitizeErrorMessage(err);
      res.status(info.status).json({ success: false, error: info.message, code: info.code });
    }
  });

  app.get('/api/metrics', (_req, res) => {
    const tasks = readTasks();
    const total = tasks.length;
    const dist = {
      think: tasks.filter((t) => t.stage === 'think').length,
      plan: tasks.filter((t) => t.stage === 'plan').length,
      act: tasks.filter((t) => t.stage === 'act').length,
      achieve: tasks.filter((t) => t.stage === 'achieve').length,
    };
    const completionRate = total > 0 ? Math.round((dist.achieve / total) * 100) : 0;
    const velocityScore = dist.achieve * 25 + dist.act * 15 + dist.plan * 8 + dist.think * 4;
    res.json({
      total_tasks: total,
      completion_rate: completionRate,
      velocity_score: velocityScore,
      distribution: dist,
    });
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OM AI Action Assistant listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
