import React, { useEffect, useState } from 'react';
import { Bell, Plus, Save, Send, Shield, Trash2, User } from 'lucide-react';
import { GlassCard } from '../components/common/GlassCard';
import { AppShell } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { AlertNotificationsConfig, DetectionThresholdsConfig } from '../types';

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [organization, setOrganization] = useState(user?.organization || '');

  const [thresholds, setThresholds] = useState<DetectionThresholdsConfig>({
    bruteForceMaxAttempts: 5,
    bruteForceWindowSeconds: 60,
    excessiveRequestsPerMinute: 60,
    highRiskScoreThreshold: 70,
    criticalRiskScoreThreshold: 85,
    autoBlockHighRisk: true,
    enableRealtimeStream: true,
  });
  const [notifications, setNotifications] = useState<AlertNotificationsConfig>({
    emailAlertsEnabled: true,
    recipientEmail: 'soc-alerts@threatlens.ai',
    slackWebhookEnabled: false,
    slackWebhookUrl: '',
    notifyOnSeverity: ['HIGH', 'CRITICAL'],
    notifyOnBruteForce: true,
    notifyOnExcessiveRequests: true,
    digestIntervalMinutes: 30,
  });
  const [blockedIps, setBlockedIps] = useState<string[]>([]);
  const [newIp, setNewIp] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [testingNotify, setTestingNotify] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setOrganization(user.organization);
    }
  }, [user]);

  useEffect(() => {
    api.getSettings().then((data) => {
      setThresholds(data.thresholds);
      setNotifications(data.notifications);
      setBlockedIps(data.blockedIps);
    });
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.updateProfile({ fullName, organization });
    await refreshUser();
    setStatusMessage('Analyst profile updated.');
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await api.updateThresholds(thresholds);
    setThresholds(updated);
    setStatusMessage('Detection engine thresholds saved.');
  };

  const handleSaveNotifications = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await api.updateNotifications(notifications);
    setNotifications(updated);
    setStatusMessage('Alert notification preferences saved.');
  };

  const handleTestNotification = async () => {
    setTestingNotify(true);
    try {
      const result = await api.testNotification();
      setStatusMessage(
        `Notification test — Email: ${result.email.sent ? 'Sent' : result.email.reason || 'Skipped'} | Slack: ${result.slack.sent ? 'Sent' : result.slack.reason || 'Skipped'}`
      );
    } finally {
      setTestingNotify(false);
    }
  };

  const handleAddIp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIp.trim()) return;
    const updated = await api.addBlockedIp(newIp);
    setBlockedIps(updated);
    setNewIp('');
    setStatusMessage(`Added ${newIp.trim()} to edge blocklist.`);
  };

  const handleRemoveIp = async (ip: string) => {
    const updated = await api.removeBlockedIp(ip);
    setBlockedIps(updated);
    setStatusMessage(`Removed ${ip} from edge blocklist.`);
  };

  return (
    <AppShell title="SOC Engine & Security Settings">
      <div className="space-y-6">
        {statusMessage && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
            {statusMessage}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Detection Thresholds */}
          <GlassCard
            title="Threat Detection Thresholds"
            subtitle="Configure behavioral anomaly triggers and automated edge mitigation"
          >
            <form onSubmit={handleSaveThresholds} className="space-y-4 text-xs">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-slate-300">Brute Force Max Attempts</label>
                  <input
                    type="number"
                    min={2}
                    value={thresholds.bruteForceMaxAttempts}
                    onChange={(e) =>
                      setThresholds({ ...thresholds, bruteForceMaxAttempts: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-obsidian-950 px-3 py-2 text-white outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Brute Force Window (sec)</label>
                  <input
                    type="number"
                    min={10}
                    value={thresholds.bruteForceWindowSeconds}
                    onChange={(e) =>
                      setThresholds({
                        ...thresholds,
                        bruteForceWindowSeconds: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-obsidian-950 px-3 py-2 text-white outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Excessive Requests / Min</label>
                  <input
                    type="number"
                    min={10}
                    value={thresholds.excessiveRequestsPerMinute}
                    onChange={(e) =>
                      setThresholds({
                        ...thresholds,
                        excessiveRequestsPerMinute: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-obsidian-950 px-3 py-2 text-white outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">High Risk Score Threshold</label>
                  <input
                    type="number"
                    min={40}
                    max={99}
                    value={thresholds.highRiskScoreThreshold}
                    onChange={(e) =>
                      setThresholds({
                        ...thresholds,
                        highRiskScoreThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-obsidian-950 px-3 py-2 text-white outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950/70 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-slate-200">
                  <Shield className="h-4 w-4 text-cyan-400" />
                  Auto-Block High Risk Requests (HTTP 403)
                </span>
                <input
                  type="checkbox"
                  checked={thresholds.autoBlockHighRisk}
                  onChange={(e) =>
                    setThresholds({ ...thresholds, autoBlockHighRisk: e.target.checked })
                  }
                  className="accent-cyan-500"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950/70 px-3.5 py-2.5">
                <span className="text-slate-200">Enable Real-Time SSE Broadcasts</span>
                <input
                  type="checkbox"
                  checked={thresholds.enableRealtimeStream}
                  onChange={(e) =>
                    setThresholds({ ...thresholds, enableRealtimeStream: e.target.checked })
                  }
                  className="accent-cyan-500"
                />
              </label>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 font-semibold text-white shadow-glow hover:brightness-110"
              >
                <Save className="h-4 w-4" /> Save Detection Policy
              </button>
            </form>
          </GlassCard>

          {/* Notification Channels */}
          <GlassCard
            title="Email & Slack Alert Notifications"
            subtitle="Dispatch alerts for High/Critical detections, Brute Force, and Excessive Requests"
          >
            <form onSubmit={handleSaveNotifications} className="space-y-4 text-xs">
              <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950/70 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-slate-200">
                  <Bell className="h-4 w-4 text-violet-400" />
                  Nodemailer Email Alerts
                </span>
                <input
                  type="checkbox"
                  checked={notifications.emailAlertsEnabled}
                  onChange={(e) =>
                    setNotifications({ ...notifications, emailAlertsEnabled: e.target.checked })
                  }
                  className="accent-cyan-500"
                />
              </label>

              <div>
                <label className="mb-1 block text-slate-300">Recipient SOC Email</label>
                <input
                  type="email"
                  value={notifications.recipientEmail}
                  onChange={(e) =>
                    setNotifications({ ...notifications, recipientEmail: e.target.value })
                  }
                  placeholder="soc-alerts@threatlens.ai"
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-950 px-3 py-2 text-white outline-none focus:border-cyan-500"
                />
              </div>

              <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950/70 px-3.5 py-2.5">
                <span className="text-slate-200">Slack Webhook Dispatch</span>
                <input
                  type="checkbox"
                  checked={notifications.slackWebhookEnabled}
                  onChange={(e) =>
                    setNotifications({ ...notifications, slackWebhookEnabled: e.target.checked })
                  }
                  className="accent-cyan-500"
                />
              </label>

              <div>
                <label className="mb-1 block text-slate-300">Slack Incoming Webhook URL</label>
                <input
                  type="url"
                  value={notifications.slackWebhookUrl}
                  onChange={(e) =>
                    setNotifications({ ...notifications, slackWebhookUrl: e.target.value })
                  }
                  placeholder="https://hooks.slack.com/services/..."
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-950 px-3 py-2 text-white outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950/70 px-3 py-2">
                  <span className="text-slate-200">Trigger: Brute Force</span>
                  <input
                    type="checkbox"
                    checked={notifications.notifyOnBruteForce}
                    onChange={(e) =>
                      setNotifications({ ...notifications, notifyOnBruteForce: e.target.checked })
                    }
                    className="accent-cyan-500"
                  />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950/70 px-3 py-2">
                  <span className="text-slate-200">Trigger: Excessive Requests</span>
                  <input
                    type="checkbox"
                    checked={notifications.notifyOnExcessiveRequests}
                    onChange={(e) =>
                      setNotifications({
                        ...notifications,
                        notifyOnExcessiveRequests: e.target.checked,
                      })
                    }
                    className="accent-cyan-500"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-600 px-4 py-2 font-semibold text-white hover:brightness-110"
                >
                  <Save className="h-4 w-4" /> Save Notification Rules
                </button>
                <button
                  type="button"
                  onClick={handleTestNotification}
                  disabled={testingNotify}
                  className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {testingNotify ? 'Testing...' : 'Send Test Alert'}
                </button>
              </div>
            </form>
          </GlassCard>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Edge IP Blocklist */}
          <GlassCard
            title="Edge WAF IP Blocklist"
            subtitle="Source IPs in this list receive elevated risk scores and immediate mitigation"
          >
            <form onSubmit={handleAddIp} className="mb-4 flex flex-wrap gap-2">
              <input
                type="text"
                value={newIp}
                onChange={(e) => setNewIp(e.target.value)}
                placeholder="Enter IPv4/IPv6 address (e.g. 203.0.113.55)"
                className="min-w-[240px] flex-1 rounded-xl border border-slate-700 bg-obsidian-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <Plus className="h-4 w-4" /> Block IP
              </button>
            </form>

            <div className="flex flex-wrap gap-2.5">
              {blockedIps.map((ip) => (
                <div
                  key={ip}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-950/90 px-3 py-1.5 font-mono text-xs text-rose-200"
                >
                  <span>{ip}</span>
                  <button
                    onClick={() => handleRemoveIp(ip)}
                    title="Remove from blocklist"
                    className="text-slate-400 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Analyst Profile Settings */}
          <GlassCard
            title="Analyst Profile"
            subtitle="Update your SOC display name and assigned organization"
          >
            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              <div>
                <label className="mb-1 block text-slate-300">Full Name</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-obsidian-950 py-2 pl-9 pr-3 text-white outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Organization</label>
                <input
                  type="text"
                  required
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-950 px-3 py-2 text-white outline-none focus:border-cyan-500"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                <Save className="h-4 w-4" /> Update Profile
              </button>
            </form>
          </GlassCard>
        </div>
      </div>
    </AppShell>
  );
};
