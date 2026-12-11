import React, { useCallback, useEffect, useState } from 'react';
import { Filter, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import { GlassCard } from '../components/common/GlassCard';
import { SeverityBadge } from '../components/common/SeverityBadge';
import { AppShell } from '../components/layout/AppShell';
import { api, subscribeToThreatStream } from '../services/api';
import { TrafficLog } from '../types';

export const TrafficMonitoringPage: React.FC = () => {
  const [logs, setLogs] = useState<TrafficLog[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('ALL');
  const [suspiciousOnly, setSuspiciousOnly] = useState(false);
  const [selectedLog, setSelectedLog] = useState<TrafficLog | null>(null);
  const [streamConnected, setStreamConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  const loadTraffic = useCallback(async () => {
    try {
      const data = await api.listTrafficLogs({
        search: search || undefined,
        method,
        suspiciousOnly,
        limit: 50,
      });
      setLogs(data.items);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  }, [search, method, suspiciousOnly]);

  useEffect(() => {
    loadTraffic();
  }, [loadTraffic]);

  useEffect(() => {
    const unsubscribe = subscribeToThreatStream({
      onConnected: () => setStreamConnected(true),
      onTraffic: (incoming) => {
        setLogs((prev) => [incoming, ...prev.filter((l) => l.id !== incoming.id)].slice(0, 50));
        setTotal((prev) => prev + 1);
      },
      onError: () => setStreamConnected(false),
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleSimulate = async () => {
    setSimulating(true);
    try {
      await api.simulateTraffic(10, 0.5);
      await loadTraffic();
    } finally {
      setSimulating(false);
    }
  };

  return (
    <AppShell
      title="Real-Time Traffic Monitoring"
      onSimulateTraffic={handleSimulate}
      simulating={simulating}
      streamConnected={streamConnected}
    >
      <div className="space-y-6">
        {/* Filter Toolbar */}
        <GlassCard>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <div className="relative min-w-[240px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by IP, URL, User-Agent, or payload..."
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-950/90 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-slate-400" />
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-obsidian-950/90 px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500"
                >
                  <option value="ALL">All Methods</option>
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </select>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-950/90 px-3 py-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={suspiciousOnly}
                  onChange={(e) => setSuspiciousOnly(e.target.checked)}
                  className="accent-rose-500"
                />
                Suspicious Only
              </label>
            </div>

            <button
              onClick={loadTraffic}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-obsidian-950/90 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh ({total})
            </button>
          </div>
        </GlassCard>

        {/* Request Logs Table */}
        <GlassCard
          title="HTTP Request Logs"
          subtitle="Click any row to inspect full payload signatures and MITRE ATT&CK metadata"
        >
          {loading ? (
            <div className="h-48 animate-pulse rounded-xl bg-slate-900/50" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-3 pr-4">Source IP</th>
                    <th className="py-3 pr-4">Request Type</th>
                    <th className="py-3 pr-4">URL Accessed</th>
                    <th className="py-3 pr-4">User Agent</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Risk / Threat</th>
                    <th className="py-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {logs.map((log) => (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className={`cursor-pointer transition hover:bg-slate-800/40 ${
                        log.isSuspicious ? 'bg-rose-500/[0.03]' : ''
                      }`}
                    >
                      <td className="py-3 pr-4 font-mono">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                            {log.geoCountry}
                          </span>
                          <span className="text-cyan-300">{log.sourceIp}</span>
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-200">
                          {log.requestMethod}
                        </span>
                      </td>
                      <td className="max-w-[260px] truncate py-3 pr-4 font-mono text-slate-200">
                        {log.urlAccessed}
                        {log.queryParams ? `?${log.queryParams}` : ''}
                      </td>
                      <td className="max-w-[200px] truncate py-3 pr-4 text-slate-400">
                        {log.userAgent}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                            log.responseStatus >= 400
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {log.responseStatus}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono font-bold ${
                              log.riskScore >= 70
                                ? 'text-rose-400'
                                : log.riskScore >= 40
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                            }`}
                          >
                            {log.riskScore}
                          </span>
                          {log.detections && log.detections[0] && (
                            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                              {log.detections[0].threatType}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 font-mono text-slate-400">
                        {new Date(log.requestTimestamp).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        {/* Packet / Payload Inspector Drawer */}
        {selectedLog && (
          <GlassCard
            title={`Deep Request Inspection — ${selectedLog.sourceIp}`}
            subtitle={`Request ID: ${selectedLog.requestId}`}
            action={
              <button
                onClick={() => setSelectedLog(null)}
                className="text-xs font-medium text-slate-400 hover:text-white"
              >
                Close Inspector
              </button>
            }
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-slate-800 bg-obsidian-950/70 p-4 text-xs">
                <p>
                  <span className="text-slate-400">Method & Endpoint:</span>{' '}
                  <span className="font-mono text-cyan-300">
                    {selectedLog.requestMethod} {selectedLog.urlAccessed}
                  </span>
                </p>
                <p>
                  <span className="text-slate-400">Query Params:</span>{' '}
                  <span className="font-mono text-rose-200">
                    {selectedLog.queryParams || 'None'}
                  </span>
                </p>
                <p>
                  <span className="text-slate-400">User Agent:</span>{' '}
                  <span className="text-slate-200">{selectedLog.userAgent}</span>
                </p>
                <p>
                  <span className="text-slate-400">Latency / Status:</span>{' '}
                  <span className="font-mono text-slate-200">
                    HTTP {selectedLog.responseStatus} • {selectedLog.responseTimeMs}ms
                  </span>
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-800 bg-obsidian-950/70 p-4 text-xs">
                {selectedLog.detections && selectedLog.detections.length > 0 ? (
                  selectedLog.detections.map((det) => (
                    <div key={det.id} className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-rose-400" />
                        <span className="font-semibold text-white">{det.threatType}</span>
                        <SeverityBadge severity={det.severity} />
                      </div>
                      <p className="text-slate-400">
                        Rule: <span className="font-mono text-slate-200">{det.matchedRule}</span>
                      </p>
                      <p className="text-slate-400">
                        MITRE Tactic: <span className="text-cyan-300">{det.mitreTactic}</span>
                      </p>
                      <p className="text-slate-400">
                        Action:{' '}
                        <span className="font-mono text-emerald-300">{det.mitigationAction}</span>
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-emerald-400">
                    Clean request. No malicious signatures or behavioral anomalies detected.
                  </p>
                )}
              </div>
            </div>
          </GlassCard>
        )}
      </div>
    </AppShell>
  );
};
