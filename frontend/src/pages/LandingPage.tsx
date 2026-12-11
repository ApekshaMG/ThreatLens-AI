import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Cpu,
  Eye,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';

const CAPABILITIES = [
  {
    icon: ShieldAlert,
    title: '7-Vector Payload Inspection',
    desc: 'Detects SQL Injection, XSS, Command Injection, Directory Traversal, Brute Force, Volumetric Spikes, and Suspicious Query Params.',
  },
  {
    icon: Activity,
    title: 'Real-Time SOC Telemetry',
    desc: 'Stream live HTTP edge logs with millisecond risk scoring, MITRE ATT&CK mapping, and instant automated mitigation.',
  },
  {
    icon: Cpu,
    title: 'Adaptive Risk Scoring',
    desc: 'Combines signature matching, multi-vector correlation, scanner fingerprinting, and blocklist intelligence into a 0–100 score.',
  },
  {
    icon: Eye,
    title: 'Interactive Heatmaps & Timelines',
    desc: 'Visualize hourly attack trends, threat distribution pies, temporal risk heatmaps, and top adversarial origin IPs.',
  },
];

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100">
      {/* Top Navbar */}
      <nav className="sticky top-0 z-30 border-b border-slate-800/80 bg-obsidian-950/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 shadow-glow">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-white">
              ThreatLens <span className="text-cyan-400">AI</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:text-white"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/50 bg-cyan-500/20 px-4 py-2 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-500/30 shadow-glow"
            >
              Launch SOC Console
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6 lg:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-medium text-cyan-300">
              <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
              Enterprise Web Application Threat Intelligence
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              See Every Attack Vector{' '}
              <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-violet-400 bg-clip-text text-transparent">
                Before It Breaches.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              ThreatLens AI analyzes web application traffic logs in real time, isolates anomalous
              behavioral patterns, computes composite security risk scores, and equips your SOC team
              with actionable intelligence.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110"
              >
                Open SOC Command Center
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-900/80 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-cyan-500/40 hover:text-white"
              >
                Create Analyst Account
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                OWASP Top-10 Rule Engine
              </span>
              <span className="flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-cyan-400" />
                JWT + RBAC Protected
              </span>
              <span className="flex items-center gap-1.5">
                <Terminal className="h-4 w-4 text-violet-400" />
                MySQL Telemetry Store
              </span>
            </div>
          </div>

          {/* Live Telemetry Preview Card */}
          <div className="glass-panel relative overflow-hidden rounded-3xl p-6 shadow-glow">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span className="ml-2 font-mono text-xs text-slate-400">
                  threatlens-edge-inspector.log
                </span>
              </div>
              <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                ACTIVE
              </span>
            </div>

            <div className="space-y-3 font-mono text-xs">
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                <div className="flex items-center justify-between text-rose-300">
                  <span className="font-semibold">[CRITICAL] SQL_INJECTION</span>
                  <span>RISK: 96/100</span>
                </div>
                <p className="mt-1 text-slate-300">
                  185.220.101.45 → GET /api/v1/users/profile?id=1 UNION SELECT...
                </p>
                <p className="mt-1 text-[11px] text-emerald-300">Action: BLOCKED (HTTP 403)</p>
              </div>

              <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3">
                <div className="flex items-center justify-between text-orange-300">
                  <span className="font-semibold">[HIGH] COMMAND_INJECTION</span>
                  <span>RISK: 95/100</span>
                </div>
                <p className="mt-1 text-slate-300">
                  103.145.13.88 → POST /api/v1/system/ping?host=8.8.8.8;cat /etc/shadow
                </p>
                <p className="mt-1 text-[11px] text-emerald-300">Action: BLOCKED (HTTP 403)</p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-obsidian-950/80 p-3">
                <div className="flex items-center justify-between text-cyan-300">
                  <span className="font-semibold">[CLEAN] LEGITIMATE_TRAFFIC</span>
                  <span>RISK: 4/100</span>
                </div>
                <p className="mt-1 text-slate-400">
                  104.28.14.72 → GET /api/v1/products?category=cloud (HTTP 200 • 34ms)
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div key={cap.title} className="glass-panel-hover rounded-2xl p-5">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/15 text-cyan-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold text-white">{cap.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{cap.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
