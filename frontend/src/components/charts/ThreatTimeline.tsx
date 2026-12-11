import React from 'react';
import { SeverityLevel } from '../../types';
import { SeverityBadge } from '../common/SeverityBadge';

interface ThreatTimelineItem {
  id: number;
  sourceIp: string;
  label: string;
  severity: SeverityLevel;
  riskScore: number;
  matchedRule: string;
  matchedPayload: string | null;
  mitreTactic: string | null;
  mitigationAction: string;
  urlAccessed: string;
  detectedAt: string;
}

export const ThreatTimeline: React.FC<{ items: ThreatTimelineItem[] }> = ({ items }) => {
  return (
    <div className="relative space-y-4 pl-5 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-slate-800">
      {items.length === 0 ? (
        <p className="py-6 text-xs text-slate-400">No threat timeline events yet.</p>
      ) : (
        items.map((item) => (
          <div key={item.id} className="relative rounded-xl border border-slate-800/80 bg-obsidian-950/60 p-3.5">
            <span
              className={`absolute -left-[17px] top-4 h-2.5 w-2.5 rounded-full border-2 border-obsidian-950 ${
                item.severity === 'CRITICAL'
                  ? 'bg-rose-400'
                  : item.severity === 'HIGH'
                    ? 'bg-orange-400'
                    : 'bg-amber-400'
              }`}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={item.severity} />
                <span className="text-sm font-semibold text-slate-100">{item.label}</span>
                <span className="font-mono text-xs text-cyan-300">{item.sourceIp}</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {new Date(item.detectedAt).toLocaleString()}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="rounded bg-slate-800/80 px-2 py-0.5 font-mono text-[11px] text-slate-200">
                {item.urlAccessed}
              </span>
              <span>Rule: {item.matchedRule}</span>
              <span>•</span>
              <span className="text-emerald-300 font-mono text-[11px]">{item.mitigationAction}</span>
              <span>•</span>
              <span className="font-mono text-[11px] text-rose-300">Risk {item.riskScore}/100</span>
            </div>

            {item.matchedPayload && (
              <pre className="mt-2 overflow-x-auto rounded-lg border border-slate-800 bg-obsidian-900/90 px-3 py-2 font-mono text-[11px] text-rose-200">
                {item.matchedPayload}
              </pre>
            )}
          </div>
        ))
      )}
    </div>
  );
};
