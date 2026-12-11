import React from 'react';

interface KpiWidgetProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ReactNode;
  accent?: 'cyan' | 'rose' | 'amber' | 'violet' | 'emerald';
  badge?: string;
}

const ACCENT_MAP = {
  cyan: 'from-cyan-500/20 to-cyan-500/5 border-cyan-500/30 text-cyan-400',
  rose: 'from-rose-500/20 to-rose-500/5 border-rose-500/30 text-rose-400',
  amber: 'from-amber-500/20 to-amber-500/5 border-amber-500/30 text-amber-400',
  violet: 'from-violet-500/20 to-violet-500/5 border-violet-500/30 text-violet-400',
  emerald: 'from-emerald-500/20 to-emerald-500/5 border-emerald-500/30 text-emerald-400',
};

export const KpiWidget: React.FC<KpiWidgetProps> = ({
  label,
  value,
  sublabel,
  icon,
  accent = 'cyan',
  badge,
}) => {
  return (
    <div className="glass-panel-hover relative overflow-hidden rounded-2xl p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-50">{value}</p>
        </div>
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl border bg-gradient-to-br ${ACCENT_MAP[accent]}`}
        >
          {icon}
        </div>
      </div>
      {(sublabel || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {sublabel && <span className="text-slate-400">{sublabel}</span>}
          {badge && (
            <span className="rounded-md bg-slate-800/80 px-2 py-0.5 font-mono text-[11px] text-slate-200">
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
