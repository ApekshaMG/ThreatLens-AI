import React from 'react';

interface RiskHeatmapProps {
  cells: Array<{
    dayOfWeek: number;
    hourOfDay: number;
    avgRisk: number;
    eventCount: number;
  }>;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = [0, 3, 6, 9, 12, 15, 18, 21];

function riskToColor(risk: number): string {
  if (risk >= 85) return 'bg-rose-500/85 border-rose-400/50 text-white';
  if (risk >= 70) return 'bg-orange-500/70 border-orange-400/40 text-white';
  if (risk >= 45) return 'bg-amber-500/50 border-amber-400/30 text-amber-100';
  if (risk > 0) return 'bg-cyan-500/30 border-cyan-400/30 text-cyan-100';
  return 'bg-slate-900/70 border-slate-800/70 text-slate-600';
}

export const RiskHeatmap: React.FC<RiskHeatmapProps> = ({ cells }) => {
  const lookup = new Map<string, { avgRisk: number; eventCount: number }>();
  for (const c of cells) {
    const bucketHour = Math.floor(c.hourOfDay / 3) * 3;
    const key = `${c.dayOfWeek}-${bucketHour}`;
    const existing = lookup.get(key);
    if (!existing) {
      lookup.set(key, { avgRisk: c.avgRisk, eventCount: c.eventCount });
    } else {
      lookup.set(key, {
        avgRisk: Math.max(existing.avgRisk, c.avgRisk),
        eventCount: existing.eventCount + c.eventCount,
      });
    }
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <div className="min-w-[440px] space-y-1.5">
          <div className="grid grid-cols-9 gap-1.5 text-[10px] font-mono text-slate-400">
            <div />
            {HOURS.map((h) => (
              <div key={h} className="text-center">
                {String(h).padStart(2, '0')}h
              </div>
            ))}
          </div>

          {DAYS.map((dayLabel, dayIdx) => (
            <div key={dayLabel} className="grid grid-cols-9 items-center gap-1.5">
              <span className="font-mono text-[11px] text-slate-400">{dayLabel}</span>
              {HOURS.map((h) => {
                const cell = lookup.get(`${dayIdx}-${h}`);
                const risk = cell?.avgRisk || 0;
                const count = cell?.eventCount || 0;
                return (
                  <div
                    key={`${dayIdx}-${h}`}
                    title={`${dayLabel} ${String(h).padStart(2, '0')}:00 — Risk: ${risk}, Events: ${count}`}
                    className={`flex h-8 items-center justify-center rounded-md border font-mono text-[10px] transition hover:scale-105 ${riskToColor(
                      risk
                    )}`}
                  >
                    {risk > 0 ? risk : '·'}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 text-[11px] text-slate-400">
        <span>Risk Intensity:</span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-800" /> None
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-cyan-500/40" /> Low
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-500/60" /> Medium
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-orange-500/75" /> High
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/90" /> Critical
        </span>
      </div>
    </div>
  );
};
