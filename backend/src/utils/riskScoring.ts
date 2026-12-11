import { DetectionMatch, SeverityLevel, ThreatType } from '../types';

export const THREAT_LABELS: Record<ThreatType, string> = {
  SQL_INJECTION: 'SQL Injection',
  XSS: 'Cross-Site Scripting (XSS)',
  BRUTE_FORCE: 'Brute Force Attempt',
  EXCESSIVE_REQUESTS: 'Excessive Requests',
  DIRECTORY_TRAVERSAL: 'Directory Traversal',
  COMMAND_INJECTION: 'Command Injection',
  SUSPICIOUS_QUERY_PARAMS: 'Suspicious Query Params',
};

export function scoreToSeverity(score: number): SeverityLevel {
  if (score >= 88) return 'CRITICAL';
  if (score >= 70) return 'HIGH';
  if (score >= 45) return 'MEDIUM';
  return 'LOW';
}

export function computeCompositeRiskScore(
  matches: DetectionMatch[],
  context: {
    isKnownBlockedIp?: boolean;
    suspiciousUserAgent?: boolean;
    errorStatusCode?: number;
  }
): number {
  if (matches.length === 0) {
    let baseline = 5;
    if (context.suspiciousUserAgent) baseline += 18;
    if (context.errorStatusCode && context.errorStatusCode >= 400) baseline += 8;
    return Math.min(35, baseline);
  }

  const maxMatchScore = Math.max(...matches.map((m) => m.riskScore));
  const multiVectorBonus = Math.min(15, (matches.length - 1) * 7);
  const blocklistBonus = context.isKnownBlockedIp ? 8 : 0;
  const uaBonus = context.suspiciousUserAgent ? 5 : 0;

  return Math.min(100, maxMatchScore + multiVectorBonus + blocklistBonus + uaBonus);
}

export function deriveSecurityStatus(
  threatScore: number,
  openCriticalCount: number
): 'OPTIMAL' | 'ELEVATED' | 'GUARDED' | 'CRITICAL' {
  if (openCriticalCount >= 5 || threatScore >= 80) return 'CRITICAL';
  if (openCriticalCount >= 2 || threatScore >= 55) return 'ELEVATED';
  if (threatScore >= 30) return 'GUARDED';
  return 'OPTIMAL';
}
