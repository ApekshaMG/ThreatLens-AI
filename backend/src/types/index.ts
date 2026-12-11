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

export interface UserRecord {
  id: number;
  full_name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  organization: string;
  avatar_color: string;
  is_active: number;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface AuthUserDTO {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  organization: string;
  avatarColor: string;
  lastLoginAt: string | null;
}

export interface JwtPayload {
  userId: number;
  email: string;
  role: UserRole;
}

export interface IncomingTrafficPayload {
  sourceIp: string;
  geoCountry?: string;
  userAgent: string;
  requestMethod: HttpMethod;
  urlAccessed: string;
  queryParams?: string;
  requestHeaders?: Record<string, string>;
  requestBody?: string;
  responseStatus: number;
  responseTimeMs?: number;
  bytesSent?: number;
  requestTimestamp?: string;
}

export interface DetectionMatch {
  threatType: ThreatType;
  severity: SeverityLevel;
  riskScore: number;
  confidence: number;
  matchedRule: string;
  matchedPayload: string;
  mitreTactic: string;
  mitigationAction: MitigationAction;
  title: string;
  description: string;
}

export interface TrafficLogDTO {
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
  detections?: ThreatDetectionDTO[];
}

export interface ThreatDetectionDTO {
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

export interface AlertDTO {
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

export interface ReportDTO {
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

export interface DashboardSummaryDTO {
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
  recentAlerts: AlertDTO[];
  recentTraffic: TrafficLogDTO[];
}
