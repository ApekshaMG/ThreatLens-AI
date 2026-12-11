import React from 'react';
import { Ban, ShieldAlert } from 'lucide-react';
import { ThreatType } from '../../types';

interface TopAttackSourcesProps {
  sources: Array<{
    sourceIp: string;
    geoCountry: string;
    attackCount: number;
    maxRiskScore: number;
    primaryThreat: ThreatType;
    isBlocked: boolean;
  }>;
  onBlockIp?: (ip: string) => void;
}

export const TopAttackSources: React.FC<TopAttackSourcesProps> = ({ sources, onBlockIp }) => {
  const maxCount = Math.max(1, ...sources.map((s) => s.attackCount));

  return (
    <div className="space-y-3">
      {sources.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-400">No adversarial source IPs recorded.</p>
      ) : (
        sources.map((source) => {
          const widthPct = Math.max(12, Math.round((source.attackCount / maxCount) * 100));
          return (
            <div
              key={source.sourceIp}
              className="rounded-xl border border-slate-800/80 bg-obsidian-950/60 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
                    {source.geoCountry}
                  </span>
                  <span className="font-mono text-xs font-semibold text-cyan-300">
                    {source.sourceIp}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {source.primaryThreat.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-rose-300">
                    Risk {source.maxRiskScore}
                  </span>
                  {source.isBlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <ShieldAlert className="h-3 w-3" /> BLOCKED
                    </span>
                  ) : (
                    onBlockIp && (
                      <button
                        onClick={() => onBlockIp(source.sourceIp)}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/25"
                      >
                        <Ban className="h-3 w-3" /> Block
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="mt-2 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-amber-500 to-rose-500"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {source.attackCount} hits
                </span>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
