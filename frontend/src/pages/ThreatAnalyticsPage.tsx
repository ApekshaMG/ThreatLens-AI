import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AttackTrendChart } from '../components/charts/AttackTrendChart';
import { RiskHeatmap } from '../components/charts/RiskHeatmap';
import { ThreatDistributionPie } from '../components/charts/ThreatDistributionPie';
import { ThreatTimeline } from '../components/charts/ThreatTimeline';
import { TopAttackSources } from '../components/charts/TopAttackSources';
import { GlassCard } from '../components/common/GlassCard';
import { SeverityBadge } from '../components/common/SeverityBadge';
import { AppShell } from '../components/layout/AppShell';
import { api, subscribeToThreatStream } from '../services/api';
import { ThreatAnalyticsData } from '../types';

export const ThreatAnalyticsPage: React.FC = () => {
  const [data, setData] = useState<ThreatAnalyticsData | null>(null);
  const [streamConnected, setStreamConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await api.getThreatAnalytics();
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
    const unsubscribe = subscribeToThreatStream({
      onConnected: () => setStreamConnected(true),
      onDetection: () => {
        void loadAnalytics();
      },
      onError: () => setStreamConnected(false),
    });
    return () => unsubscribe();
  }, [loadAnalytics]);

  const handleSimulate = async () => {
    setSimulating(true);
    try {
      await api.simulateTraffic(10, 0.65);
      await loadAnalytics();
    } finally {
      setSimulating(false);
    }
  };

  return (
    <AppShell
      title="Threat Intelligence & Risk Analytics"
      onSimulateTraffic={handleSimulate}
      simulating={simulating}
      streamConnected={streamConnected}
    >
      {loading || !data ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass-panel h-72 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Severity Classification Summary */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((sev) => {
              const item = data.severityBreakdown.find((s) => s.severity === sev);
              return (
                <GlassCard key={sev} className="p-4">
                  <div className="flex items-center justify-between">
                    <SeverityBadge severity={sev} />
                    <span className="font-mono text-xs text-slate-400">
                      Avg Risk {item?.avgScore || 0}
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-bold text-white">{item?.count || 0}</p>
                  <p className="mt-0.5 text-xs text-slate-400">Classified detections</p>
                </GlassCard>
              );
            })}
          </div>

          {/* Attack Trends + Distribution */}
          <div className="grid gap-6 lg:grid-cols-3">
            <GlassCard
              className="lg:col-span-2"
              title="Attack Trend Telemetry"
              subtitle="Time-bucketed progression of total vs. malicious traffic"
            >
              <AttackTrendChart data={data.attackTrends} />
            </GlassCard>
            <GlassCard
              title="Threat Distribution"
              subtitle="Breakdown across all 7 detection categories"
            >
              <ThreatDistributionPie data={data.threatDistribution} />
            </GlassCard>
          </div>

          {/* Risk Heatmap + Category Risk Scoring */}
          <div className="grid gap-6 lg:grid-cols-2">
            <GlassCard
              title="Temporal Risk Heatmap"
              subtitle="Day-of-week × 3-hour window average risk intensity"
            >
              <RiskHeatmap cells={data.riskHeatmap} />
            </GlassCard>

            <GlassCard
              title="Risk Scoring by Threat Category"
              subtitle="Average vs. peak risk scores across detected attack classes"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.threatCategories}
                    margin={{ top: 10, right: 12, left: -16, bottom: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#64748b"
                      fontSize={10}
                      tickLine={false}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                    />
                    <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#080e1a',
                        borderColor: '#1e293b',
                        borderRadius: '12px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="avgRiskScore" name="Avg Risk" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="maxRiskScore" name="Max Risk" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>
          </div>

          {/* Top Attack Sources & Threat Timeline */}
          <div className="grid gap-6 lg:grid-cols-5">
            <GlassCard
              className="lg:col-span-2"
              title="Top Attack Origins"
              subtitle="High-frequency hostile IPs and primary exploit vectors"
            >
              <TopAttackSources sources={data.topAttackSources} />
            </GlassCard>

            <GlassCard
              className="lg:col-span-3"
              title="Forensic Threat Timeline"
              subtitle="Chronological log of matched rules, payloads, and mitigations"
            >
              <div className="max-h-[480px] overflow-y-auto pr-2">
                <ThreatTimeline items={data.threatTimeline} />
              </div>
            </GlassCard>
          </div>
        </div>
      )}
    </AppShell>
  );
};
