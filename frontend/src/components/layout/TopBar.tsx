import React from 'react';
import { LogOut, Menu, Radio, ShieldCheck, Zap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface TopBarProps {
  onMenuClick: () => void;
  title: string;
  onSimulateTraffic?: () => void;
  simulating?: boolean;
  streamConnected?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  onMenuClick,
  title,
  onSimulateTraffic,
  simulating = false,
  streamConnected = true,
}) => {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-800/80 bg-obsidian-950/80 px-4 backdrop-blur-xl sm:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg border border-slate-800 bg-obsidian-900 p-2 text-slate-300 hover:border-cyan-500/40 hover:text-white lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">{title}</h1>
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span
              className={`inline-flex items-center gap-1 font-mono ${
                streamConnected ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              <Radio className={`h-3 w-3 ${streamConnected ? 'animate-pulse' : ''}`} />
              {streamConnected ? 'SSE STREAM LIVE' : 'STREAM CONNECTING'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {onSimulateTraffic && (
          <button
            onClick={onSimulateTraffic}
            disabled={simulating}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
          >
            <Zap className={`h-3.5 w-3.5 ${simulating ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">
              {simulating ? 'Simulating...' : 'Simulate Attack Burst'}
            </span>
            <span className="sm:hidden">Simulate</span>
          </button>
        )}

        <div className="hidden items-center gap-2.5 rounded-xl border border-slate-800 bg-obsidian-900/80 px-3 py-1.5 md:flex">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-white"
            style={{ backgroundColor: user?.avatarColor || '#06b6d4' }}
          >
            {user?.fullName?.charAt(0) || 'A'}
          </div>
          <div className="leading-tight">
            <p className="text-xs font-medium text-slate-100">{user?.fullName}</p>
            <p className="flex items-center gap-1 font-mono text-[10px] text-cyan-400">
              <ShieldCheck className="h-3 w-3" />
              {user?.role}
            </p>
          </div>
        </div>

        <button
          onClick={logout}
          title="Sign out"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-obsidian-900/80 px-2.5 py-2 text-xs text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
