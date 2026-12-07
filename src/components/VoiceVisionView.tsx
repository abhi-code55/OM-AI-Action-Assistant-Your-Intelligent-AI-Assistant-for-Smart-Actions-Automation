import React, { useEffect, useRef, useState } from 'react';
import { Camera, Mic, MicOff, Monitor, Send, Square, Volume2, VolumeX } from 'lucide-react';
import { sendChatMessage } from '../services/api';
import type { UserPreferences } from '../types';

interface VoiceVisionViewProps {
  prefs: UserPreferences;
  onUpdatePrefs: (updates: Partial<UserPreferences>) => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const PERSONAS = [
  { id: 'jarvis', name: 'J.A.R.V.I.S.', pitch: 0.9, style: 'calm, analytical technical collaborator' },
  { id: 'friday', name: 'F.R.I.D.A.Y.', pitch: 1.12, style: 'sharp, proactive engineering assistant' },
  { id: 'nova', name: 'Nova', pitch: 1.08, style: 'warm, creative brainstorming partner' },
  { id: 'atlas', name: 'Atlas', pitch: 0.85, style: 'structured project and systems architect' },
];

export const VoiceVisionView: React.FC<VoiceVisionViewProps> = ({
  prefs,
  onUpdatePrefs,
  onNotify,
}) => {
  const [personaId, setPersonaId] = useState<string>(prefs.voicePersona || 'jarvis');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [userTranscript, setUserTranscript] = useState('');
  const [assistantReply, setAssistantReply] = useState('Ready for voice or visual inspection.');
  const [manualPrompt, setManualPrompt] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [screenActive, setScreenActive] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<{ stop: () => void } | null>(null);

  const activePersona = PERSONAS.find((p) => p.id === personaId) || PERSONAS[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let phase = 0;
    const draw = () => {
      phase += listening || speaking ? 0.08 : 0.02;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const baseR = 64;
      const amp = speaking ? 14 : listening ? 9 : 3;

      ctx.strokeStyle = speaking ? '#22d3ee' : listening ? '#10b981' : '#64748b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const angle = (i / 72) * Math.PI * 2;
        const r = baseR + Math.sin(angle * 6 + phase) * amp;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [listening, speaking]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      recRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const speak = (text: string) => {
    if (speakerMuted || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = prefs.language || 'en-US';
    utter.rate = prefs.voiceSpeed || 1.0;
    utter.pitch = activePersona.pitch;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const askVoiceAssistant = async (text: string, imageBase64?: string) => {
    const clean = text.trim();
    if (!clean && !imageBase64) return;
    setUserTranscript(clean || 'Analyzing visual feed...');
    try {
      const res = await sendChatMessage({
        prompt: clean || 'Describe what you see in this frame clearly and concisely.',
        mode: 'general',
        model: prefs.model,
        history: [],
        systemPrompt: `Persona ${activePersona.name}: ${activePersona.style}.`,
        language: prefs.language,
        voiceMode: true,
        images: imageBase64 ? [{ mimeType: 'image/jpeg', data: imageBase64 }] : undefined,
      });
      const reply = res.text || 'No response received.';
      setAssistantReply(reply);
      speak(reply);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Voice request failed';
      setAssistantReply(msg);
      onNotify(msg, 'error');
    }
  };

  const toggleMic = () => {
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      onNotify('Speech recognition is not supported in this browser. Use the text box below.', 'info');
      return;
    }

    const rec = new Recognition();
    rec.lang = prefs.language || 'en-US';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const spoken = e.results[0]?.[0]?.transcript || '';
      if (spoken.trim()) askVoiceAssistant(spoken);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  };

  const stopMedia = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
    setScreenActive(false);
  };

  const startCamera = async () => {
    stopMedia();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraActive(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Camera access denied.', 'error');
    }
  };

  const startScreen = async () => {
    stopMedia();
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setScreenActive(true);
      stream.getVideoTracks()[0].onended = () => stopMedia();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Screen share unavailable or cancelled.', 'info');
    }
  };

  const captureAndAnalyze = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = Math.min(video.videoWidth, 960);
    c.height = Math.round((c.width / video.videoWidth) * video.videoHeight);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.85);
    const base64 = dataUrl.split(',')[1];
    askVoiceAssistant(manualPrompt || 'Analyze what is visible in this view.', base64);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[var(--bg-canvas)]">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Persona Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex flex-wrap items-center gap-1.5">
            {PERSONAS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPersonaId(p.id);
                  onUpdatePrefs({ voicePersona: p.id });
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  personaId === p.id
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSpeakerMuted((m) => !m)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
            >
              {speakerMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {speakerMuted ? 'Muted' : 'Speaker On'}
            </button>
            {speaking && (
              <button
                type="button"
                onClick={() => {
                  window.speechSynthesis?.cancel();
                  setSpeaking(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-rose-500 text-white cursor-pointer"
              >
                <Square className="w-3 h-3" />
                Stop Speech
              </button>
            )}
          </div>
        </div>

        {/* Visualizer & Transcript */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col items-center justify-center gap-4">
            <canvas ref={canvasRef} width={220} height={220} className="w-48 h-48" />
            <div className="text-xs font-mono text-[var(--text-muted)]">
              {speaking ? 'SPEAKING' : listening ? 'LISTENING' : 'STANDBY'} · {activePersona.name}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={toggleMic}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                  listening
                    ? 'bg-rose-500 text-white'
                    : 'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)]'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {listening ? 'Stop Mic' : 'Start Mic'}
              </button>
              <button
                type="button"
                onClick={cameraActive ? stopMedia : startCamera}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                {cameraActive ? 'Stop Camera' : 'Camera'}
              </button>
              <button
                type="button"
                onClick={screenActive ? stopMedia : startScreen}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
              >
                <Monitor className="w-4 h-4" />
                {screenActive ? 'Stop Screen' : 'Share Screen'}
              </button>
            </div>
          </div>

          <div className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col justify-between gap-4">
            {(cameraActive || screenActive) && (
              <div className="relative rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-black">
                <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-44 object-contain" />
                <button
                  type="button"
                  onClick={captureAndAnalyze}
                  className="absolute bottom-2 right-2 px-3 py-1 rounded-md text-xs font-medium bg-[var(--accent-primary)] text-white cursor-pointer"
                >
                  Analyze Frame
                </button>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">You</div>
                <div className="mt-1 text-sm text-[var(--text-primary)]">
                  {userTranscript || 'Speak or enter a voice prompt below.'}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--accent-primary)]">
                  {activePersona.name}
                </div>
                <div className="mt-1 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {assistantReply}
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualPrompt.trim()) return;
                const q = manualPrompt;
                setManualPrompt('');
                askVoiceAssistant(q);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={manualPrompt}
                onChange={(e) => setManualPrompt(e.target.value)}
                placeholder="Type a quick spoken prompt..."
                className="flex-1 px-3 py-2 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                className="p-2 rounded-lg bg-[var(--accent-primary)] text-white cursor-pointer"
                aria-label="Send voice prompt"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
