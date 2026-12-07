import React, { useMemo, useState } from 'react';
import { BarChart3, LineChart as LineChartIcon } from 'lucide-react';

interface CsvChartCardProps {
  fileName: string;
  csvText: string;
}

interface ColumnSummary {
  name: string;
  numericValues: number[];
  min: number;
  max: number;
  mean: number;
  nullCount: number;
}

function parseCsv(text: string): { headers: string[]; rows: string[][] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };

  const splitLine = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitLine(lines[0]);
  const rows = lines.slice(1).map(splitLine);
  return { headers, rows };
}

export const CsvChartCard: React.FC<CsvChartCardProps> = ({ fileName, csvText }) => {
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [selectedColIdx, setSelectedColIdx] = useState<number>(0);

  const parsed = useMemo(() => parseCsv(csvText), [csvText]);

  const numericColumns = useMemo<ColumnSummary[]>(() => {
    return parsed.headers
      .map((name, colIdx) => {
        const nums: number[] = [];
        let nullCount = 0;
        for (const row of parsed.rows) {
          const val = row[colIdx];
          if (val === undefined || val === '') {
            nullCount++;
            continue;
          }
          const n = Number(val);
          if (!Number.isNaN(n) && Number.isFinite(n)) {
            nums.push(n);
          }
        }
        if (nums.length === 0) return null;
        const min = Math.min(...nums);
        const max = Math.max(...nums);
        const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
        return { name, numericValues: nums, min, max, mean, nullCount };
      })
      .filter((c): c is ColumnSummary => c !== null);
  }, [parsed]);

  if (parsed.headers.length === 0 || parsed.rows.length === 0) return null;

  const activeCol = numericColumns[selectedColIdx] || numericColumns[0];
  const sampleValues = activeCol ? activeCol.numericValues.slice(0, 24) : [];
  const labelCol = parsed.headers[0];
  const maxVal = sampleValues.length > 0 ? Math.max(...sampleValues, 1) : 1;
  const minVal = sampleValues.length > 0 ? Math.min(...sampleValues, 0) : 0;
  const range = Math.max(maxVal - minVal, 1e-6);

  return (
    <div className="my-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">{fileName}</div>
          <div className="text-xs text-[var(--text-muted)] tabular-nums">
            {parsed.rows.length} rows · {parsed.headers.length} columns · {numericColumns.length} numeric fields
          </div>
        </div>
        {numericColumns.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              value={selectedColIdx}
              onChange={(e) => setSelectedColIdx(Number(e.target.value))}
              className="px-2.5 py-1 rounded-md text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            >
              {numericColumns.map((col, idx) => (
                <option key={col.name} value={idx}>
                  {col.name}
                </option>
              ))}
            </select>
            <div className="flex items-center p-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`p-1 rounded cursor-pointer ${
                  chartType === 'bar'
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
                title="Bar chart"
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setChartType('line')}
                className={`p-1 rounded cursor-pointer ${
                  chartType === 'line'
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
                title="Line chart"
              >
                <LineChartIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {activeCol && sampleValues.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)]">
              <div className="text-[var(--text-muted)]">Min</div>
              <div className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {activeCol.min.toFixed(2)}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)]">
              <div className="text-[var(--text-muted)]">Max</div>
              <div className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {activeCol.max.toFixed(2)}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)]">
              <div className="text-[var(--text-muted)]">Mean</div>
              <div className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {activeCol.mean.toFixed(2)}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)]">
              <div className="text-[var(--text-muted)]">Missing</div>
              <div className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {activeCol.nullCount}
              </div>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 600 180" className="w-full h-44">
              <line x1="36" y1="150" x2="585" y2="150" stroke="currentColor" className="text-[var(--border-subtle)]" />
              {chartType === 'bar' ? (
                sampleValues.map((val, idx) => {
                  const barW = Math.max(8, Math.floor(520 / sampleValues.length) - 4);
                  const x = 44 + idx * (520 / sampleValues.length);
                  const h = Math.max(4, ((val - minVal) / range) * 125);
                  const y = 150 - h;
                  const rowLabel = parsed.rows[idx]?.[0] || `#${idx + 1}`;
                  return (
                    <g key={idx}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx="3"
                        fill="var(--accent-primary)"
                        opacity="0.88"
                      >
                        <title>{`${labelCol}: ${rowLabel} | ${activeCol.name}: ${val}`}</title>
                      </rect>
                    </g>
                  );
                })
              ) : (
                <>
                  <polyline
                    fill="none"
                    stroke="var(--accent-primary)"
                    strokeWidth="2.5"
                    points={sampleValues
                      .map((val, idx) => {
                        const x = 44 + (idx * 520) / Math.max(sampleValues.length - 1, 1);
                        const y = 150 - ((val - minVal) / range) * 125;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                  {sampleValues.map((val, idx) => {
                    const x = 44 + (idx * 520) / Math.max(sampleValues.length - 1, 1);
                    const y = 150 - ((val - minVal) / range) * 125;
                    return (
                      <circle key={idx} cx={x} cy={y} r="3.5" fill="var(--accent-primary)">
                        <title>{`${activeCol.name}: ${val}`}</title>
                      </circle>
                    );
                  })}
                </>
              )}
              <text x="6" y="24" fontSize="10" fill="currentColor" className="text-[var(--text-muted)] font-mono">
                {maxVal.toFixed(1)}
              </text>
              <text x="6" y="150" fontSize="10" fill="currentColor" className="text-[var(--text-muted)] font-mono">
                {minVal.toFixed(1)}
              </text>
            </svg>
          </div>
        </>
      )}
    </div>
  );
};
