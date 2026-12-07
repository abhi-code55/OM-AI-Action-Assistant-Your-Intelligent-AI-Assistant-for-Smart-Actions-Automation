import React, { useEffect, useRef, useState } from 'react';
import { Download, Plus, RotateCcw, Sparkles } from 'lucide-react';
import { generateThoughtGraph } from '../services/api';

interface ThoughtNode {
  id: string;
  label: string;
  category: string;
  description: string;
  x: number;
  y: number;
}

interface ThoughtEdge {
  from: string;
  to: string;
}

const DEFAULT_NODES: ThoughtNode[] = [
  { id: 'core', label: 'OM Core', category: 'Kernel', description: 'Central multimodal coordinator connecting planning, code, and vision.', x: 380, y: 220 },
  { id: 'think', label: 'Think & Scope', category: 'Stage 1', description: 'Analyze requirements, edge cases, and constraints.', x: 180, y: 120 },
  { id: 'plan', label: 'Plan Milestones', category: 'Stage 2', description: 'Break down dependencies and ordered deliverables.', x: 580, y: 120 },
  { id: 'act', label: 'Act & Build', category: 'Stage 3', description: 'Write verified code, 3D geometry, or documents.', x: 180, y: 330 },
  { id: 'achieve', label: 'Achieve & Verify', category: 'Stage 4', description: 'Validate outputs against acceptance criteria.', x: 580, y: 330 },
];

const DEFAULT_EDGES: ThoughtEdge[] = [
  { from: 'core', to: 'think' },
  { from: 'core', to: 'plan' },
  { from: 'core', to: 'act' },
  { from: 'core', to: 'achieve' },
  { from: 'think', to: 'plan' },
  { from: 'plan', to: 'achieve' },
];

export const ThoughtMapView: React.FC<{
  onNotify: (msg: string, type?: 'info' | 'success' | 'error') => void;
}> = ({ onNotify }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [nodes, setNodes] = useState<ThoughtNode[]>(DEFAULT_NODES);
  const [edges, setEdges] = useState<ThoughtEdge[]>(DEFAULT_EDGES);
  const [selectedId, setSelectedId] = useState<string>('core');
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);

  const dragRef = useRef<{ id: string | null; offsetX: number; offsetY: number }>({
    id: null,
    offsetX: 0,
    offsetY: 0,
  });

  const selectedNode = nodes.find((n) => n.id === selectedId) || nodes[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const parent = canvas.parentElement;
    if (parent) {
      canvas.width = parent.clientWidth || 760;
      canvas.height = parent.clientHeight || 480;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle dot grid
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    for (let x = 20; x < canvas.width; x += 28) {
      for (let y = 20; y < canvas.height; y += 28) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    // Draw edges
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)';
    ctx.lineWidth = 2;
    for (const edge of edges) {
      const a = nodes.find((n) => n.id === edge.from);
      const b = nodes.find((n) => n.id === edge.to);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Draw nodes
    for (const node of nodes) {
      const isSelected = node.id === selectedId;
      ctx.fillStyle = isSelected ? '#0284c7' : '#111827';
      ctx.strokeStyle = isSelected ? '#38bdf8' : 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = isSelected ? 2.5 : 1.5;

      const w = 148;
      const h = 48;
      const rx = node.x - w / 2;
      const ry = node.y - h / 2;

      ctx.beginPath();
      ctx.roundRect(rx, ry, w, h, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.label.slice(0, 20), node.x, node.y - 6);

      ctx.fillStyle = isSelected ? '#e0f2fe' : '#94a3b8';
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillText(node.category.slice(0, 18), node.x, node.y + 11);
    }
  }, [nodes, edges, selectedId]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = getPointerPos(e);
    const hit = [...nodes]
      .reverse()
      .find((n) => Math.abs(pos.x - n.x) <= 74 && Math.abs(pos.y - n.y) <= 24);
    if (hit) {
      setSelectedId(hit.id);
      dragRef.current = { id: hit.id, offsetX: pos.x - hit.x, offsetY: pos.y - hit.y };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.id) return;
    const pos = getPointerPos(e);
    const id = dragRef.current.id;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === id
          ? { ...n, x: pos.x - dragRef.current.offsetX, y: pos.y - dragRef.current.offsetY }
          : n
      )
    );
  };

  const handlePointerUp = () => {
    dragRef.current.id = null;
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || loading) return;
    setLoading(true);
    try {
      const data = await generateThoughtGraph(topic.trim());
      const count = data.nodes.length;
      const cx = 380;
      const cy = 220;
      const positioned: ThoughtNode[] = data.nodes.map((n, idx) => {
        if (idx === 0) return { ...n, x: cx, y: cy };
        const angle = ((idx - 1) / Math.max(count - 1, 1)) * Math.PI * 2;
        return {
          ...n,
          x: Math.round(cx + Math.cos(angle) * 210),
          y: Math.round(cy + Math.sin(angle) * 145),
        };
      });
      setNodes(positioned);
      setEdges(data.edges);
      if (positioned[0]) setSelectedId(positioned[0].id);
      setTopic('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to generate graph', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAddNode = () => {
    const id = `node-${Date.now()}`;
    const newNode: ThoughtNode = {
      id,
      label: `Concept ${nodes.length + 1}`,
      category: 'Custom',
      description: 'Double-click or connect to map dependencies.',
      x: 220 + (nodes.length % 4) * 90,
      y: 140 + (nodes.length % 3) * 85,
    };
    setNodes((prev) => [...prev, newNode]);
    if (selectedNode) {
      setEdges((prev) => [...prev, { from: selectedNode.id, to: id }]);
    }
    setSelectedId(id);
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'om-thought-map.png';
    a.click();
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 bg-[#0b101b]">
      <div className="flex-1 relative min-h-[380px]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="w-full h-full cursor-grab active:cursor-grabbing"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleAddNode}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900/90 border border-white/15 text-slate-100 hover:border-cyan-400 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Node
          </button>
          <button
            type="button"
            onClick={() => {
              setNodes(DEFAULT_NODES);
              setEdges(DEFAULT_EDGES);
              setSelectedId('core');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900/90 border border-white/15 text-slate-100 hover:border-cyan-400 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900/90 border border-white/15 text-slate-100 hover:border-cyan-400 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export PNG
          </button>
        </div>
      </div>

      {/* Node Inspector */}
      <div className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between gap-4 shrink-0">
        {selectedNode && (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[var(--accent-primary)]">
              Selected Node · {selectedNode.category}
            </div>
            <div className="text-base font-bold text-[var(--text-primary)]">
              {selectedNode.label}
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed m-0">
              {selectedNode.description}
            </p>
          </div>
        )}

        <form onSubmit={handleGenerate} className="space-y-2 pt-4 border-t border-[var(--border-subtle)]">
          <label className="block text-xs font-semibold text-[var(--text-primary)]">
            Generate Map from Topic
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Microservices Architecture"
            className="w-full px-3 py-2 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
          <button
            type="submit"
            disabled={loading || !topic.trim()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {loading ? 'Mapping...' : 'Generate Map'}
          </button>
        </form>
      </div>
    </div>
  );
};
