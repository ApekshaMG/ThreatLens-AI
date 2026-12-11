import React, { useCallback, useEffect, useState } from 'react';
import { Download, FilePlus2, FileSpreadsheet, FileText } from 'lucide-react';
import { GlassCard } from '../components/common/GlassCard';
import { AppShell } from '../components/layout/AppShell';
import { api } from '../services/api';
import { ReportItem, ReportType } from '../types';

export const ReportsPage: React.FC = () => {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [title, setTitle] = useState('SOC Executive Security Assessment');
  const [reportType, setReportType] = useState<ReportType>('EXECUTIVE_SUMMARY');
  const [hoursBack, setHoursBack] = useState(24);
  const [generating, setGenerating] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    const data = await api.listReports();
    setReports(data);
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setExportError(null);
    try {
      await api.generateReport({ title, reportType, hoursBack, format: 'PDF' });
      await loadReports();
    } finally {
      setGenerating(false);
    }
  };

  const handleExport = async (report: ReportItem, format: 'pdf' | 'csv' | 'json') => {
    setExportError(null);
    try {
      await api.downloadReport(report.id, report.reportCode, format);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  return (
    <AppShell title="Threat Intelligence & Compliance Reports">
      <div className="space-y-6">
        {exportError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {exportError}
          </div>
        )}

        {/* Generate New Report */}
        <GlassCard
          title="Generate New Intelligence Report"
          subtitle="Aggregate MySQL traffic telemetry, detections, and alerts into PDF, CSV, or JSON"
        >
          <form onSubmit={handleGenerate} className="grid gap-4 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-300">Report Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-obsidian-950/90 px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Report Type</label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as ReportType)}
                className="w-full rounded-xl border border-slate-700 bg-obsidian-950/90 px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500"
              >
                <option value="EXECUTIVE_SUMMARY">Executive Summary</option>
                <option value="SECURITY_ASSESSMENT">Security Assessment</option>
                <option value="THREAT_INTELLIGENCE">Threat Intelligence Summary</option>
                <option value="INCIDENT_AUDIT">Incident Audit</option>
                <option value="COMPLIANCE_SOC2">SOC2 Compliance</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Lookback Window</label>
              <div className="flex gap-2">
                <select
                  value={hoursBack}
                  onChange={(e) => setHoursBack(Number(e.target.value))}
                  className="flex-1 rounded-xl border border-slate-700 bg-obsidian-950/90 px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500"
                >
                  <option value={6}>Last 6h</option>
                  <option value={24}>Last 24h</option>
                  <option value={72}>Last 72h</option>
                  <option value={168}>Last 7d</option>
                </select>
                <button
                  type="submit"
                  disabled={generating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-glow hover:brightness-110 disabled:opacity-60"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  {generating ? 'Building...' : 'Generate'}
                </button>
              </div>
            </div>
          </form>
        </GlassCard>

        {/* Generated Reports Archive */}
        <div className="space-y-4">
          {reports.map((report) => {
            const recs = Array.isArray(report.findings?.recommendations)
              ? (report.findings.recommendations as string[])
              : [];
            return (
              <GlassCard key={report.id}>
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md border border-cyan-500/35 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-300">
                        <FileSpreadsheet className="h-3 w-3" />
                        {report.reportCode}
                      </span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                        {report.reportType}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {new Date(report.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-white">{report.title}</h3>
                    <p className="text-xs leading-relaxed text-slate-300">{report.summary}</p>

                    <div className="grid gap-3 pt-2 sm:grid-cols-4">
                      <div className="rounded-xl border border-slate-800 bg-obsidian-950/70 p-2.5">
                        <p className="text-[10px] uppercase text-slate-400">Total Requests</p>
                        <p className="font-mono text-sm font-bold text-white">
                          {report.totalRequests.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-obsidian-950/70 p-2.5">
                        <p className="text-[10px] uppercase text-slate-400">Suspicious</p>
                        <p className="font-mono text-sm font-bold text-amber-300">
                          {report.suspiciousCount.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-obsidian-950/70 p-2.5">
                        <p className="text-[10px] uppercase text-slate-400">Critical Alerts</p>
                        <p className="font-mono text-sm font-bold text-rose-400">
                          {report.criticalAlerts}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-obsidian-950/70 p-2.5">
                        <p className="text-[10px] uppercase text-slate-400">Avg Risk Score</p>
                        <p className="font-mono text-sm font-bold text-cyan-300">
                          {report.avgRiskScore}/100
                        </p>
                      </div>
                    </div>

                    {recs.length > 0 && (
                      <div className="pt-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Recommended Mitigations
                        </p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-300">
                          {recs.map((rec, i) => (
                            <li key={i}>{rec}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      onClick={() => handleExport(report, 'pdf')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
                    >
                      <FileText className="h-3.5 w-3.5" /> PDF
                    </button>
                    <button
                      onClick={() => handleExport(report, 'csv')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-obsidian-950 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
                    >
                      <Download className="h-3.5 w-3.5" /> CSV
                    </button>
                    <button
                      onClick={() => handleExport(report, 'json')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
                    >
                      <Download className="h-3.5 w-3.5" /> JSON
                    </button>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
};
