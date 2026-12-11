import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '../config/database';
import { AlertNotificationsConfig, DetectionThresholdsConfig } from '../types';

interface SettingRow extends RowDataPacket {
  setting_key: string;
  setting_value: string | Record<string, unknown> | string[];
}

const DEFAULT_THRESHOLDS: DetectionThresholdsConfig = {
  bruteForceMaxAttempts: 5,
  bruteForceWindowSeconds: 60,
  excessiveRequestsPerMinute: 60,
  highRiskScoreThreshold: 70,
  criticalRiskScoreThreshold: 85,
  autoBlockHighRisk: true,
  enableRealtimeStream: true,
};

const DEFAULT_NOTIFICATIONS: AlertNotificationsConfig = {
  emailAlertsEnabled: true,
  recipientEmail: 'soc-alerts@threatlens.ai',
  slackWebhookEnabled: false,
  slackWebhookUrl: '',
  notifyOnSeverity: ['HIGH', 'CRITICAL'],
  notifyOnBruteForce: true,
  notifyOnExcessiveRequests: true,
  digestIntervalMinutes: 30,
};

function parseJsonValue<T>(raw: string | Record<string, unknown> | unknown[], fallback: T): T {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return (raw as T) ?? fallback;
}

export const settingsService = {
  async getAllSettings(): Promise<{
    thresholds: DetectionThresholdsConfig;
    notifications: AlertNotificationsConfig;
    blockedIps: string[];
  }> {
    const rows = await query<SettingRow[]>(
      'SELECT setting_key, setting_value FROM SystemSettings'
    );

    let thresholds = { ...DEFAULT_THRESHOLDS };
    let notifications = { ...DEFAULT_NOTIFICATIONS };
    let blockedIps: string[] = [];

    for (const row of rows) {
      if (row.setting_key === 'detection_thresholds') {
        thresholds = {
          ...DEFAULT_THRESHOLDS,
          ...parseJsonValue<Partial<DetectionThresholdsConfig>>(row.setting_value, {}),
        };
      } else if (row.setting_key === 'alert_notifications') {
        notifications = {
          ...DEFAULT_NOTIFICATIONS,
          ...parseJsonValue<Partial<AlertNotificationsConfig>>(row.setting_value, {}),
        };
      } else if (row.setting_key === 'blocked_ips') {
        blockedIps = parseJsonValue<string[]>(row.setting_value, []);
      }
    }

    return { thresholds, notifications, blockedIps };
  },

  async getThresholds(): Promise<DetectionThresholdsConfig> {
    const all = await this.getAllSettings();
    return all.thresholds;
  },

  async getBlockedIps(): Promise<string[]> {
    const all = await this.getAllSettings();
    return all.blockedIps;
  },

  async updateThresholds(
    thresholds: Partial<DetectionThresholdsConfig>,
    userId?: number
  ): Promise<DetectionThresholdsConfig> {
    const current = await this.getThresholds();
    const merged: DetectionThresholdsConfig = { ...current, ...thresholds };

    await execute(
      `INSERT INTO SystemSettings (setting_key, setting_value, updated_by)
       VALUES ('detection_thresholds', ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
      [JSON.stringify(merged), userId ?? null]
    );

    return merged;
  },

  async updateNotifications(
    notifications: Partial<AlertNotificationsConfig>,
    userId?: number
  ): Promise<AlertNotificationsConfig> {
    const all = await this.getAllSettings();
    const merged: AlertNotificationsConfig = { ...all.notifications, ...notifications };

    await execute(
      `INSERT INTO SystemSettings (setting_key, setting_value, updated_by)
       VALUES ('alert_notifications', ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
      [JSON.stringify(merged), userId ?? null]
    );

    return merged;
  },

  async addBlockedIp(ip: string, userId?: number): Promise<string[]> {
    const current = await this.getBlockedIps();
    const normalized = ip.trim();
    if (!normalized) return current;
    const updated = Array.from(new Set([...current, normalized]));

    await execute(
      `INSERT INTO SystemSettings (setting_key, setting_value, updated_by)
       VALUES ('blocked_ips', ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
      [JSON.stringify(updated), userId ?? null]
    );

    return updated;
  },

  async removeBlockedIp(ip: string, userId?: number): Promise<string[]> {
    const current = await this.getBlockedIps();
    const updated = current.filter((item) => item !== ip.trim());

    await execute(
      `INSERT INTO SystemSettings (setting_key, setting_value, updated_by)
       VALUES ('blocked_ips', ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
      [JSON.stringify(updated), userId ?? null]
    );

    return updated;
  },
};
