export type UserRole = 'ADMIN' | 'SOC_ANALYST' | 'VIEWER';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export type ThreatType =
  | 'SQL_INJECTION'
  | 'XSS'
  | 'BRUTE_FORCE'
  | 'EXCESSIVE_REQUESTS'
  | 'DIRECTORY_TRAVERSAL'
  | 'COMMAND_INJECTION'
  | 'SUSPICIOUS_QUERY_PARAMS';

export type AlertThreatType = ThreatType | 'ANOMALY';

export type SeverityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type MitigationAction = 'LOGGED' | 'FLAGGED' | 'RATE_LIMITED' | 'BLOCKED';

export type AlertStatus = 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'FALSE_POSITIVE';

export type ReportType =
  | 'EXECUTIVE_SUMMARY'
  | 'SECURITY_ASSESSMENT'
  | 'INCIDENT_AUDIT'
  | 'THREAT_INTELLIGENCE'
  | 'COMPLIANCE_SOC2';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  organization: string;
  avatarColor: string;
  lastLoginAt: string | null;
}

export interface ThreatDetection {
  id: number;
  trafficLogId: number;
  sourceIp: string;
  threatType: ThreatType;
  severity: SeverityLevel;
  riskScore: number;
  confidence: number;
  matchedRule: string;
  matchedPayload: string | null;
  mitreTactic: string | null;
  mitigationAction: MitigationAction;
  detectedAt: string;
}

export interface TrafficLog {
  id: number;
  requestId: string;
  sourceIp: string;
  geoCountry: string;
  userAgent: string;
  requestMethod: HttpMethod;
  urlAccessed: string;
  queryParams: string | null;
  responseStatus: number;
  responseTimeMs: number;
  bytesSent: number;
  isSuspicious: boolean;
  riskScore: number;
  requestTimestamp: string;
  detections?: ThreatDetection[];
}

export interface AlertItem {
  id: number;
  alertCode: string;
  threatDetectionId: number | null;
  title: string;
  description: string;
  threatType: AlertThreatType;
  severity: SeverityLevel;
  status: AlertStatus;
  sourceIp: string;
  targetEndpoint: string;
  riskScore: number;
  assignedTo: number | null;
  assignedToName?: string | null;
  resolutionNotes: string | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface ReportItem {
  id: number;
  reportCode: string;
  title: string;
  reportType: ReportType;
  periodStart: string;
  periodEnd: string;
  totalRequests: number;
  suspiciousCount: number;
  criticalAlerts: number;
  avgRiskScore: number;
  summary: string;
  findings: Record<string, unknown>;
  generatedBy: number | null;
  generatedByName?: string | null;
  format: 'JSON' | 'CSV' | 'PDF';
  createdAt: string;
}

export interface DashboardSummary {
  kpis: {
    totalRequests: number;
    suspiciousRequests: number;
    highRiskIps: number;
    detectedAttacks: number;
    threatScore: number;
    securityStatus: 'OPTIMAL' | 'ELEVATED' | 'GUARDED' | 'CRITICAL';
    suspiciousRatePercent: number;
  };
  attackTrends: Array<{
    bucket: string;
    totalRequests: number;
    suspiciousRequests: number;
    blockedAttacks: number;
  }>;
  threatDistribution: Array<{
    threatType: ThreatType;
    label: string;
    count: number;
    percentage: number;
  }>;
  topAttackSources: Array<{
    sourceIp: string;
    geoCountry: string;
    attackCount: number;
    maxRiskScore: number;
    primaryThreat: ThreatType;
    isBlocked: boolean;
  }>;
  recentAlerts: AlertItem[];
  recentTraffic: TrafficLog[];
}

export interface ThreatAnalyticsData {
  kpis: DashboardSummary['kpis'];
  attackTrends: DashboardSummary['attackTrends'];
  threatDistribution: DashboardSummary['threatDistribution'];
  topAttackSources: DashboardSummary['topAttackSources'];
  severityBreakdown: Array<{
    severity: SeverityLevel;
    count: number;
    avgScore: number;
  }>;
  threatCategories: Array<{
    threatType: ThreatType;
    label: string;
    count: number;
    avgRiskScore: number;
    maxRiskScore: number;
    blockedCount: number;
  }>;
  riskHeatmap: Array<{
    dayOfWeek: number;
    hourOfDay: number;
    avgRisk: number;
    eventCount: number;
  }>;
  threatTimeline: Array<{
    id: number;
    sourceIp: string;
    threatType: ThreatType;
    label: string;
    severity: SeverityLevel;
    riskScore: number;
    confidence: number;
    matchedRule: string;
    matchedPayload: string | null;
    mitreTactic: string | null;
    mitigationAction: string;
    urlAccessed: string;
    detectedAt: string;
  }>;
}

export interface DetectionThresholdsConfig {
  bruteForceMaxAttempts: number;
  bruteForceWindowSeconds: number;
  excessiveRequestsPerMinute: number;
  highRiskScoreThreshold: number;
  criticalRiskScoreThreshold: number;
  autoBlockHighRisk: boolean;
  enableRealtimeStream: boolean;
}

export interface AlertNotificationsConfig {
  emailAlertsEnabled: boolean;
  recipientEmail: string;
  slackWebhookEnabled: boolean;
  slackWebhookUrl: string;
  notifyOnSeverity: SeverityLevel[];
  notifyOnBruteForce: boolean;
  notifyOnExcessiveRequests: boolean;
  digestIntervalMinutes: number;
}
