import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Flame,
  Gauge,
  Globe,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AttackTrendChart } from '../components/charts/AttackTrendChart';
import { ThreatDistributionPie } from '../components/charts/ThreatDistributionPie';
import { TopAttackSources } from '../components/charts/TopAttackSources';
import { GlassCard } from '../components/common/GlassCard';
import { KpiWidget } from '../components/common/KpiWidget';
import { SeverityBadge } from '../components/common/SeverityBadge';
import { StatusBadge } from '../components/common/StatusBadge';
import { AppShell } from '../components/layout/AppShell';
import { api, subscribeToThreatStream } from '../services/api';
import { DashboardSummary, ThreatDetection } from '../types';

export const DashboardPage: React.FC = () => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [liveDetections, setLiveDetections] = useState<ThreatDetection[]>([]);
  const [streamConnected, setStreamConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      const data = await api.getDashboardSummary();
      setSummary(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();

    const unsubscribe = subscribeToThreatStream({
      onConnected: () => setStreamConnected(true),
      onDashboard: (liveSummary) => {
        setSummary(liveSummary);
        setLoading(false);
      },
      onTraffic: (incomingLog) => {
        setSummary((prev) =>
          prev
            ? {
                ...prev,
                recentTraffic: [incomingLog, ...prev.recentTraffic.filter((l) => l.id !== incomingLog.id)].slice(0, 8),
              }
            : prev
        );
      },
      onDetection: (detection) => {
        setLiveDetections((prev) => [detection, ...prev].slice(0, 6));
      },
      onAlert: (incomingAlert) => {
        setSummary((prev) =>
          prev
            ? {
                ...prev,
                recentAlerts: [
                  incomingAlert,
                  ...prev.recentAlerts.filter((a) => a.id !== incomingAlert.id),
                ].slice(0, 5),
              }
            : prev
        );
      },
      onError: () => setStreamConnected(false),
    });

    return () => {
      unsubscribe();
    };
  }, [loadSummary]);

  const handleSimulate = async () => {
    setSimulating(true);
    try {
      await api.simulateTraffic(8, 0.5);
    } finally {
      setSimulating(false);
    }
  };

  const handleBlockIp = async (ip: string) => {
    await api.blockIpFromAlert(ip);
  };

  const kpis = summary?.kpis;
  const securityAccent =
    kpis?.securityStatus === 'CRITICAL'
      ? 'rose'
      : kpis?.securityStatus === 'ELEVATED'
        ? 'amber'
        : 'emerald';

  return (
    <AppShell
      title="SOC Command Overview"
      onSimulateTraffic={handleSimulate}
      simulating={simulating}
      streamConnected={streamConnected}
    >
      {loading || !summary ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="glass-panel h-28 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* 6 Required SOC Dashboard KPI Widgets */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <KpiWidget
              label="Total Requests"
              value={summary.kpis.totalRequests.toLocaleString()}
              sublabel="Inspected HTTP logs"
              icon={<Activity className="h-5 w-5" />}
              accent="cyan"
            />
            <KpiWidget
              label="Suspicious Requests"
              value={summary.kpis.suspiciousRequests.toLocaleString()}
              sublabel="Flagged anomalies"
              badge={`${summary.kpis.suspiciousRatePercent}%`}
              icon={<AlertTriangle className="h-5 w-5" />}
              accent="amber"
            />
            <KpiWidget
              label="High Risk IPs"
              value={summary.kpis.highRiskIps}
              sublabel="Score >= 70 origins"
              icon={<Globe className="h-5 w-5" />}
              accent="violet"
            />
            <KpiWidget
              label="Detected Attacks"
              value={summary.kpis.detectedAttacks.toLocaleString()}
              sublabel="Signature & behavioral"
              icon={<Flame className="h-5 w-5" />}
              accent="rose"
            />
            <KpiWidget
              label="Threat Score"
              value={`${summary.kpis.threatScore}/100`}
              sublabel="Composite risk index"
              icon={<Gauge className="h-5 w-5" />}
              accent={summary.kpis.threatScore >= 70 ? 'rose' : 'amber'}
            />
            <KpiWidget
              label="Security Status"
              value={summary.kpis.securityStatus}
              sublabel="Edge posture state"
              icon={
                summary.kpis.securityStatus === 'CRITICAL' ? (
                  <ShieldAlert className="h-5 w-5" />
                ) : (
                  <ShieldCheck className="h-5 w-5" />
                )
              }
              accent={securityAccent}
            />
          </div>

          {/* Live Attack Detections Ticker (Streamed via SSE) */}
          {liveDetections.length > 0 && (
            <GlassCard
              title="Live Attack Detections Stream"
              subtitle="Real-time threat signatures pushed via Server-Sent Events"
            >
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {liveDetections.map((det) => (
                  <div
                    key={`${det.id}-${det.detectedAt}`}
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <SeverityBadge severity={det.severity} />
                      <span className="font-mono font-bold text-rose-300">
                        Risk {det.riskScore}/100
                      </span>
                    </div>
                    <p className="mt-1.5 font-semibold text-white">{det.threatType}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-cyan-300">
                      {det.sourceIp} • {det.matchedRule}
                    </p>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}

          {/* Primary Charts Row */}
          <div className="grid gap-6 lg:grid-cols-3">
            <GlassCard
              className="lg:col-span-2"
              title="Real-Time Attack & Traffic Trends"
              subtitle="Hourly HTTP volume vs. suspicious payloads and blocked vectors"
            >
              <AttackTrendChart data={summary.attackTrends} />
            </GlassCard>

            <GlassCard
              title="Threat Vector Distribution"
              subtitle="Share of detected attack signatures"
            >
              <ThreatDistributionPie data={summary.threatDistribution} />
            </GlassCard>
          </div>

          {/* Secondary Operational Row */}
          <div className="grid gap-6 lg:grid-cols-5">
            <GlassCard
              className="lg:col-span-2"
              title="Top Attack Sources"
              subtitle="Adversarial IPs ranked by hit volume & risk score"
            >
              <TopAttackSources sources={summary.topAttackSources} onBlockIp={handleBlockIp} />
            </GlassCard>

            <GlassCard
              className="lg:col-span-3"
              title="Active Priority Alerts"
              subtitle="Latest high-severity incidents streamed live for SOC triage"
              action={
                <Link
                  to="/alerts"
                  className="text-xs font-semibold text-cyan-400 hover:underline"
                >
                  View All Alerts →
                </Link>
              }
            >
              <div className="space-y-3">
                {summary.recentAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800/80 bg-obsidian-950/60 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <SeverityBadge severity={alert.severity} />
                        <StatusBadge status={alert.status} />
                        <span className="font-mono text-[11px] text-slate-400">
                          {alert.alertCode}
                        </span>
                      </div>
                      <p className="truncate text-sm font-medium text-slate-100">{alert.title}</p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {alert.sourceIp} → {alert.targetEndpoint}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="font-mono text-xs font-bold text-rose-300">
                        Risk {alert.riskScore}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>

          {/* Live Recent Traffic Preview */}
          <GlassCard
            title="Live Edge Request Stream"
            subtitle="Most recent HTTP requests evaluated by ThreatLens AI"
            action={
              <Link to="/traffic" className="text-xs font-semibold text-cyan-400 hover:underline">
                Open Traffic Monitor →
              </Link>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-4">Source IP</th>
                    <th className="py-2.5 pr-4">Method</th>
                    <th className="py-2.5 pr-4">URL Accessed</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Risk Score</th>
                    <th className="py-2.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {summary.recentTraffic.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-4 font-mono text-cyan-300">{log.sourceIp}</td>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-slate-200">
                        {log.requestMethod}
                      </td>
                      <td className="max-w-xs truncate py-2.5 pr-4 font-mono text-slate-300">
                        {log.urlAccessed}
                        {log.queryParams ? `?${log.queryParams}` : ''}
                      </td>
                      <td className="py-2.5 pr-4">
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
                      <td className="py-2.5 pr-4 font-mono font-semibold">
                        <span
                          className={
                            log.riskScore >= 70
                              ? 'text-rose-400'
                              : log.riskScore >= 40
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                          }
                        >
                          {log.riskScore}/100
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-slate-400">
                        {new Date(log.requestTimestamp).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </div>
      )}
    </AppShell>
  );
};
