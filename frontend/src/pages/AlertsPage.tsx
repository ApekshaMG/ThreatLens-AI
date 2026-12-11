import React, { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle2, Eye, Search, XCircle } from 'lucide-react';
import { GlassCard } from '../components/common/GlassCard';
import { SeverityBadge } from '../components/common/SeverityBadge';
import { StatusBadge } from '../components/common/StatusBadge';
import { AppShell } from '../components/layout/AppShell';
import { api, subscribeToThreatStream } from '../services/api';
import { AlertItem, AlertStatus } from '../types';

export const AlertsPage: React.FC = () => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [counts, setCounts] = useState<Record<AlertStatus, number>>({
    OPEN: 0,
    INVESTIGATING: 0,
    RESOLVED: 0,
    FALSE_POSITIVE: 0,
  });
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});
  const [streamConnected, setStreamConnected] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    const res = await api.listAlerts({
      status: statusFilter,
      severity: severityFilter,
      search: search || undefined,
    });
    setAlerts(res.items);
    setCounts(res.countsByStatus);
  }, [statusFilter, severityFilter, search]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    const unsubscribe = subscribeToThreatStream({
      onConnected: () => setStreamConnected(true),
      onAlert: () => {
        void loadAlerts();
      },
      onError: () => setStreamConnected(false),
    });
    return () => unsubscribe();
  }, [loadAlerts]);

  const handleUpdateStatus = async (id: number, status: AlertStatus) => {
    await api.updateAlert(id, {
      status,
      resolutionNotes: notesDraft[id],
    });
    setFeedback(`Alert #${id} moved to ${status}.`);
    await loadAlerts();
  };

  const handleBlockIp = async (ip: string) => {
    await api.blockIpFromAlert(ip);
    setFeedback(`IP ${ip} added to edge WAF blocklist.`);
  };

  return (
    <AppShell title="Security Alerts & Incident Triage" streamConnected={streamConnected}>
      <div className="space-y-6">
        {feedback && (
          <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
            {feedback}
          </div>
        )}

        {/* Status Summary Strip */}
        <div className="grid gap-3 sm:grid-cols-4">
          {(['OPEN', 'INVESTIGATING', 'RESOLVED', 'FALSE_POSITIVE'] as AlertStatus[]).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(statusFilter === st ? 'ALL' : st)}
              className={`glass-panel rounded-2xl p-4 text-left transition ${
                statusFilter === st ? 'border-cyan-500/50 shadow-glow' : ''
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {st.replace('_', ' ')}
              </p>
              <p className="mt-1.5 text-2xl font-bold text-white">{counts[st] || 0}</p>
            </button>
          ))}
        </div>

        {/* Search & Severity Filter */}
        <GlassCard>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search alert code, title, endpoint, or source IP..."
                className="w-full rounded-xl border border-slate-700 bg-obsidian-950/90 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-obsidian-950/90 px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>

            <button
              onClick={() => {
                setStatusFilter('ALL');
                setSeverityFilter('ALL');
                setSearch('');
              }}
              className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:text-white"
            >
              Reset
            </button>
          </div>
        </GlassCard>

        {/* Alerts List */}
        <div className="space-y-4">
          {alerts.map((alert) => (
            <GlassCard key={alert.id}>
              <div className="flex flex-col justify-between gap-4 lg:flex-row">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityBadge severity={alert.severity} />
                    <StatusBadge status={alert.status} />
                    <span className="font-mono text-xs text-slate-400">{alert.alertCode}</span>
                    <span className="font-mono text-xs text-rose-300">
                      Risk {alert.riskScore}/100
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-white">{alert.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-300">{alert.description}</p>

                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-400">
                    <span>
                      Origin: <strong className="text-cyan-300">{alert.sourceIp}</strong>
                    </span>
                    <span>•</span>
                    <span>Target: {alert.targetEndpoint}</span>
                    <span>•</span>
                    <span>Vector: {alert.threatType}</span>
                    <span>•</span>
                    <span>{new Date(alert.createdAt).toLocaleString()}</span>
                  </div>

                  {alert.resolutionNotes && (
                    <p className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200">
                      Notes: {alert.resolutionNotes}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-col justify-between gap-2 lg:w-72">
                  <input
                    type="text"
                    value={notesDraft[alert.id] ?? ''}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({ ...prev, [alert.id]: e.target.value }))
                    }
                    placeholder="Add SOC triage note..."
                    className="rounded-xl border border-slate-700 bg-obsidian-950/90 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleUpdateStatus(alert.id, 'INVESTIGATING')}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                    >
                      <Eye className="h-3.5 w-3.5" /> Investigate
                    </button>
                    <button
                      onClick={() => handleUpdateStatus(alert.id, 'RESOLVED')}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                    </button>
                    <button
                      onClick={() => handleUpdateStatus(alert.id, 'FALSE_POSITIVE')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-700"
                    >
                      <XCircle className="h-3.5 w-3.5" /> False Pos
                    </button>
                    <button
                      onClick={() => handleBlockIp(alert.sourceIp)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                    >
                      <Ban className="h-3.5 w-3.5" /> Block IP
                    </button>
                  </div>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </AppShell>
  );
};
