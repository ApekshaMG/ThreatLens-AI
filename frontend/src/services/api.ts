import {
  AlertItem,
  AlertNotificationsConfig,
  AlertStatus,
  AuthUser,
  DashboardSummary,
  DetectionThresholdsConfig,
  ReportItem,
  ReportType,
  ThreatAnalyticsData,
  ThreatDetection,
  TrafficLog,
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'threatlens_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `API request failed (${response.status})`);
  }

  return body.data as T;
}

export interface StreamHandlers {
  onConnected?: () => void;
  onDashboard?: (summary: DashboardSummary) => void;
  onTraffic?: (log: TrafficLog) => void;
  onDetection?: (detection: ThreatDetection) => void;
  onAlert?: (alert: AlertItem) => void;
  onError?: () => void;
}

export function subscribeToThreatStream(handlers: StreamHandlers): () => void {
  const token = getAuthToken();
  if (!token) return () => {};

  const source = new EventSource(
    `${API_BASE}/traffic/stream?token=${encodeURIComponent(token)}`
  );

  source.addEventListener('connected', () => handlers.onConnected?.());

  source.addEventListener('dashboard', (event) => {
    try {
      handlers.onDashboard?.(JSON.parse((event as MessageEvent).data) as DashboardSummary);
    } catch {
      // ignore malformed frame
    }
  });

  source.addEventListener('traffic', (event) => {
    try {
      handlers.onTraffic?.(JSON.parse((event as MessageEvent).data) as TrafficLog);
    } catch {
      // ignore malformed frame
    }
  });

  source.addEventListener('detection', (event) => {
    try {
      handlers.onDetection?.(JSON.parse((event as MessageEvent).data) as ThreatDetection);
    } catch {
      // ignore malformed frame
    }
  });

  source.addEventListener('alert', (event) => {
    try {
      handlers.onAlert?.(JSON.parse((event as MessageEvent).data) as AlertItem);
    } catch {
      // ignore malformed frame
    }
  });

  source.onerror = () => {
    handlers.onError?.();
  };

  return () => {
    source.close();
  };
}

export const api = {
  async login(email: string, password: string): Promise<{ user: AuthUser; token: string }> {
    return request<{ user: AuthUser; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async register(input: {
    fullName: string;
    email: string;
    password: string;
    organization?: string;
  }): Promise<{ user: AuthUser; token: string }> {
    return request<{ user: AuthUser; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async getMe(): Promise<AuthUser> {
    return request<AuthUser>('/auth/me');
  },

  async updateProfile(updates: { fullName?: string; organization?: string }): Promise<AuthUser> {
    return request<AuthUser>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  async getDashboardSummary(): Promise<DashboardSummary> {
    return request<DashboardSummary>('/dashboard/summary');
  },

  async getThreatAnalytics(): Promise<ThreatAnalyticsData> {
    return request<ThreatAnalyticsData>('/analytics/threats');
  },

  async listTrafficLogs(params: {
    search?: string;
    method?: string;
    status?: number;
    suspiciousOnly?: boolean;
    page?: number;
    limit?: number;
  }): Promise<{ items: TrafficLog[]; total: number; page: number; limit: number }> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.method && params.method !== 'ALL') qs.set('method', params.method);
    if (params.status) qs.set('status', String(params.status));
    if (params.suspiciousOnly) qs.set('suspiciousOnly', 'true');
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return request(`/traffic?${qs.toString()}`);
  },

  async simulateTraffic(count = 8, attackRatio = 0.45): Promise<{ count: number; logs: TrafficLog[] }> {
    return request('/traffic/simulate', {
      method: 'POST',
      body: JSON.stringify({ count, attackRatio }),
    });
  },

  async listAlerts(params: {
    status?: string;
    severity?: string;
    search?: string;
  }): Promise<{ items: AlertItem[]; total: number; countsByStatus: Record<AlertStatus, number> }> {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params.severity && params.severity !== 'ALL') qs.set('severity', params.severity);
    if (params.search) qs.set('search', params.search);
    return request(`/alerts?${qs.toString()}`);
  },

  async updateAlert(
    id: number,
    updates: { status?: AlertStatus; resolutionNotes?: string }
  ): Promise<AlertItem> {
    return request<AlertItem>(`/alerts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  async blockIpFromAlert(ip: string): Promise<{ blockedIps: string[] }> {
    return request<{ blockedIps: string[] }>('/alerts/block-ip', {
      method: 'POST',
      body: JSON.stringify({ ip }),
    });
  },

  async listReports(): Promise<ReportItem[]> {
    return request<ReportItem[]>('/reports');
  },

  async generateReport(input: {
    title: string;
    reportType: ReportType;
    hoursBack?: number;
    format?: 'JSON' | 'CSV' | 'PDF';
  }): Promise<ReportItem> {
    return request<ReportItem>('/reports/generate', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async downloadReport(reportId: number, reportCode: string, format: 'pdf' | 'csv' | 'json'): Promise<void> {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE}/reports/${reportId}/export?format=${format}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!response.ok) {
      throw new Error(`Failed to export report (${response.status})`);
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${reportCode}.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  async getSettings(): Promise<{
    thresholds: DetectionThresholdsConfig;
    notifications: AlertNotificationsConfig;
    blockedIps: string[];
  }> {
    return request('/settings');
  },

  async updateThresholds(thresholds: Partial<DetectionThresholdsConfig>): Promise<DetectionThresholdsConfig> {
    return request<DetectionThresholdsConfig>('/settings/thresholds', {
      method: 'PUT',
      body: JSON.stringify(thresholds),
    });
  },

  async updateNotifications(notifications: Partial<AlertNotificationsConfig>): Promise<AlertNotificationsConfig> {
    return request<AlertNotificationsConfig>('/settings/notifications', {
      method: 'PUT',
      body: JSON.stringify(notifications),
    });
  },

  async testNotification(): Promise<{
    email: { sent: boolean; reason?: string };
    slack: { sent: boolean; reason?: string };
  }> {
    return request('/settings/test-notification', { method: 'POST' });
  },

  async addBlockedIp(ip: string): Promise<string[]> {
    return request<string[]>('/settings/blocked-ips', {
      method: 'POST',
      body: JSON.stringify({ ip }),
    });
  },

  async removeBlockedIp(ip: string): Promise<string[]> {
    return request<string[]>(`/settings/blocked-ips/${encodeURIComponent(ip)}`, {
      method: 'DELETE',
    });
  },
};
