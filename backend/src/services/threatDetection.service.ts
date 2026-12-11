import {
  DetectionMatch,
  DetectionThresholdsConfig,
  IncomingTrafficPayload,
} from '../types';
import { computeCompositeRiskScore } from '../utils/riskScoring';

interface SignatureRule {
  ruleId: string;
  pattern: RegExp;
  riskScore: number;
  confidence: number;
  mitreTactic: string;
  title: string;
  description: string;
}

const SQLI_RULES: SignatureRule[] = [
  {
    ruleId: 'SQLI_UNION_SELECT_SIGNATURE',
    pattern: /\bunion\s+(?:all\s+)?select\b/i,
    riskScore: 95,
    confidence: 98.5,
    mitreTactic: 'Initial Access / Exploit Public-Facing Application',
    title: 'SQL Injection UNION SELECT Probe',
    description: 'Detected UNION SELECT extraction payload attempting unauthorized database read.',
  },
  {
    ruleId: 'SQLI_BOOLEAN_TAUTOLOGY',
    pattern: /(?:'|")\s*(?:or|and)\s+(?:\d+\s*=\s*\d+|true|false|'[^']*'\s*=\s*'[^']*')/i,
    riskScore: 89,
    confidence: 93.0,
    mitreTactic: 'Initial Access / Exploit Public-Facing Application',
    title: 'SQL Injection Boolean Tautology Bypass',
    description: 'Detected boolean logic injection attempting authentication or filter bypass.',
  },
  {
    ruleId: 'SQLI_TIME_BASED_BLIND',
    pattern: /\b(?:sleep\s*\(|benchmark\s*\(|waitfor\s+delay|pg_sleep\s*\()\b/i,
    riskScore: 92,
    confidence: 96.0,
    mitreTactic: 'Discovery / Blind Database Enumeration',
    title: 'Time-Based Blind SQL Injection',
    description: 'Detected database delay function indicative of blind SQL injection enumeration.',
  },
  {
    ruleId: 'SQLI_SCHEMA_STACKED_QUERY',
    pattern: /(?:;\s*(?:drop|alter|truncate|delete|insert|update)\s+|information_schema\.|xp_cmdshell)/i,
    riskScore: 96,
    confidence: 97.5,
    mitreTactic: 'Impact / Data Destruction or Exfiltration',
    title: 'Stacked Query / Schema Enumeration SQLi',
    description: 'Detected high-impact stacked SQL statement or metadata schema probing.',
  },
];

const XSS_RULES: SignatureRule[] = [
  {
    ruleId: 'XSS_SCRIPT_TAG_EXFIL',
    pattern: /<\s*script\b[^>]*>[\s\S]*?(?:<\s*\/\s*script\s*>|$)/i,
    riskScore: 88,
    confidence: 96.0,
    mitreTactic: 'Execution / Client-Side Script Injection',
    title: 'Script Tag Cross-Site Scripting (XSS)',
    description: 'Detected embedded <script> tag payload targeting browser execution context.',
  },
  {
    ruleId: 'XSS_EVENT_HANDLER_INJECTION',
    pattern: /\b(?:on(?:error|load|mouseover|focus|click|input)|javascript\s*:)\s*[=(]?/i,
    riskScore: 82,
    confidence: 91.5,
    mitreTactic: 'Execution / Client-Side Script Injection',
    title: 'DOM Event Handler / URI XSS Payload',
    description: 'Detected inline DOM event handler or javascript: URI injection attempt.',
  },
  {
    ruleId: 'XSS_COOKIE_STORAGE_ACCESS',
    pattern: /(?:document\.cookie|localStorage\.getItem|sessionStorage\.getItem|<\s*(?:svg|iframe|img)\b[^>]*on\w+=)/i,
    riskScore: 90,
    confidence: 95.0,
    mitreTactic: 'Credential Access / Session Hijacking',
    title: 'XSS Session Token Exfiltration Attempt',
    description: 'Detected script payload attempting to read browser cookies or web storage.',
  },
];

const TRAVERSAL_RULES: SignatureRule[] = [
  {
    ruleId: 'LFI_DOT_DOT_SLASH_PASSWD',
    pattern: /(?:\.\.[\/\\]){2,}|(?:%2e%2e[%2f%5c]){2,}|\/etc\/(?:passwd|shadow|hosts)|\\windows\\win\.ini|boot\.ini/i,
    riskScore: 91,
    confidence: 97.0,
    mitreTactic: 'Discovery / File and Directory Discovery',
    title: 'Directory Traversal / Local File Inclusion',
    description: 'Detected path traversal sequence targeting sensitive host filesystem files.',
  },
];

const COMMAND_INJECTION_RULES: SignatureRule[] = [
  {
    ruleId: 'RCE_SHELL_SEPARATOR_CHAIN',
    pattern: /(?:;\s*(?:cat|ls|id|whoami|uname|curl|wget|bash|sh|nc|python|perl|php)\b|\|\|\s*(?:id|whoami|cat)|&&\s*(?:cat|whoami|id|curl|wget)|`[^`]+`|\$\([^)]+\))/i,
    riskScore: 95,
    confidence: 98.0,
    mitreTactic: 'Execution / Command and Scripting Interpreter',
    title: 'OS Command Injection Payload',
    description: 'Detected shell metacharacter chaining attempting arbitrary host command execution.',
  },
  {
    ruleId: 'RCE_BINARY_INVOCATION',
    pattern: /(?:\/bin\/(?:sh|bash|zsh)|cmd\.exe|powershell(?:\.exe)?\s+-(?:e|enc|encodedcommand|nop))/i,
    riskScore: 97,
    confidence: 98.5,
    mitreTactic: 'Execution / Command and Scripting Interpreter',
    title: 'Direct Shell / PowerShell Execution Attempt',
    description: 'Detected direct invocation of system command interpreter in HTTP input.',
  },
];

const SUSPICIOUS_QUERY_RULES: SignatureRule[] = [
  {
    ruleId: 'SSRF_METADATA_AND_DEBUG_PARAM',
    pattern: /(?:169\.254\.169\.254|metadata\.google\.internal|file:\/\/|gopher:\/\/|dict:\/\/)/i,
    riskScore: 84,
    confidence: 93.0,
    mitreTactic: 'Reconnaissance / Cloud Metadata SSRF',
    title: 'Cloud Metadata SSRF / Scheme Probe',
    description: 'Detected Server-Side Request Forgery probe targeting cloud instance metadata.',
  },
  {
    ruleId: 'SUSPICIOUS_PROTOTYPE_OR_DEBUG_PARAM',
    pattern: /(?:__proto__|constructor\.prototype|(?:^|[?&])(?:debug|admin|test_bypass|exec|eval|cmd)=)/i,
    riskScore: 76,
    confidence: 88.5,
    mitreTactic: 'Initial Access / Parameter Tampering',
    title: 'Suspicious Query Parameter / Prototype Pollution',
    description: 'Detected privileged debug flag, command parameter, or prototype pollution key.',
  },
];

const MALICIOUS_UA_PATTERN =
  /(?:sqlmap|nikto|nuclei|nmap|masscan|hydra|medusa|dirbuster|gobuster|ffuf|wfuzz|acunetix|nessus|burp|zaproxy|scrapy)/i;

// In-memory sliding windows for real-time behavioral anomaly detection
const requestRateWindow = new Map<string, number[]>();
const bruteForceWindow = new Map<string, number[]>();

function pruneAndRecord(
  store: Map<string, number[]>,
  key: string,
  windowMs: number,
  nowMs: number
): number {
  const cutoff = nowMs - windowMs;
  const timestamps = (store.get(key) || []).filter((ts) => ts > cutoff);
  timestamps.push(nowMs);
  store.set(key, timestamps);
  return timestamps.length;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

export interface ThreatInspectionResult {
  isSuspicious: boolean;
  riskScore: number;
  suspiciousUserAgent: boolean;
  matches: DetectionMatch[];
}

export const threatDetectionService = {
  inspectRequest(
    payload: IncomingTrafficPayload,
    thresholds: DetectionThresholdsConfig,
    blockedIps: string[] = []
  ): ThreatInspectionResult {
    const nowMs = payload.requestTimestamp
      ? new Date(payload.requestTimestamp).getTime()
      : Date.now();

    const rawSurface = [
      payload.urlAccessed || '',
      payload.queryParams || '',
      payload.requestBody || '',
    ].join(' ');
    const decodedSurface = `${rawSurface} ${safeDecode(rawSurface)}`;

    const matches: DetectionMatch[] = [];
    const autoAction = thresholds.autoBlockHighRisk ? 'BLOCKED' : 'FLAGGED';

    const evaluateGroup = (
      rules: SignatureRule[],
      threatType: DetectionMatch['threatType']
    ) => {
      for (const rule of rules) {
        const hit = decodedSurface.match(rule.pattern);
        if (hit) {
          matches.push({
            threatType,
            severity: rule.riskScore >= 88 ? 'CRITICAL' : rule.riskScore >= 70 ? 'HIGH' : 'MEDIUM',
            riskScore: rule.riskScore,
            confidence: rule.confidence,
            matchedRule: rule.ruleId,
            matchedPayload: hit[0].slice(0, 400),
            mitreTactic: rule.mitreTactic,
            mitigationAction: rule.riskScore >= thresholds.highRiskScoreThreshold ? autoAction : 'FLAGGED',
            title: `${rule.title} on ${payload.urlAccessed.slice(0, 120)}`,
            description: rule.description,
          });
          break; // one strongest match per threat category per request
        }
      }
    };

    evaluateGroup(SQLI_RULES, 'SQL_INJECTION');
    evaluateGroup(XSS_RULES, 'XSS');
    evaluateGroup(TRAVERSAL_RULES, 'DIRECTORY_TRAVERSAL');
    evaluateGroup(COMMAND_INJECTION_RULES, 'COMMAND_INJECTION');
    evaluateGroup(SUSPICIOUS_QUERY_RULES, 'SUSPICIOUS_QUERY_PARAMS');

    // Behavioral check 1: Brute Force Detection on auth endpoints
    const isAuthEndpoint = /\/(?:auth|login|signin|token|oauth|session)/i.test(
      payload.urlAccessed
    );
    const isFailedAuth = payload.responseStatus === 401 || payload.responseStatus === 403;
    if (isAuthEndpoint && (isFailedAuth || payload.requestMethod === 'POST')) {
      const attemptCount = pruneAndRecord(
        bruteForceWindow,
        payload.sourceIp,
        thresholds.bruteForceWindowSeconds * 1000,
        nowMs
      );
      if (attemptCount >= thresholds.bruteForceMaxAttempts || (isAuthEndpoint && isFailedAuth && /attempt=\d+/i.test(payload.queryParams || ''))) {
        matches.push({
          threatType: 'BRUTE_FORCE',
          severity: 'HIGH',
          riskScore: 84,
          confidence: 92.5,
          matchedRule: 'AUTH_BRUTE_FORCE_THRESHOLD',
          matchedPayload: `${attemptCount} auth attempts within ${thresholds.bruteForceWindowSeconds}s from ${payload.sourceIp}`,
          mitreTactic: 'Credential Access / Brute Force',
          mitigationAction: 'RATE_LIMITED',
          title: `Brute Force Credential Attack on ${payload.urlAccessed}`,
          description: `Source IP ${payload.sourceIp} exceeded authentication failure threshold.`,
        });
      }
    }

    // Behavioral check 2: Excessive Request Rate / Volumetric Spike
    const rpmCount = pruneAndRecord(requestRateWindow, payload.sourceIp, 60_000, nowMs);
    if (rpmCount > thresholds.excessiveRequestsPerMinute || payload.responseStatus === 429) {
      matches.push({
        threatType: 'EXCESSIVE_REQUESTS',
        severity: rpmCount > thresholds.excessiveRequestsPerMinute * 2 ? 'HIGH' : 'MEDIUM',
        riskScore: rpmCount > thresholds.excessiveRequestsPerMinute * 2 ? 81 : 72,
        confidence: 91.0,
        matchedRule: 'VOLUMETRIC_RATE_SPIKE_60RPM',
        matchedPayload: `${rpmCount} requests/min from ${payload.sourceIp} (status ${payload.responseStatus})`,
        mitreTactic: 'Impact / Endpoint Denial of Service',
        mitigationAction: 'RATE_LIMITED',
        title: `Excessive Request Rate Spike from ${payload.sourceIp}`,
        description: `Automated burst traffic exceeded ${thresholds.excessiveRequestsPerMinute} req/min baseline.`,
      });
    }

    const suspiciousUserAgent = MALICIOUS_UA_PATTERN.test(payload.userAgent || '');
    const isKnownBlockedIp = blockedIps.includes(payload.sourceIp);

    const riskScore = computeCompositeRiskScore(matches, {
      isKnownBlockedIp,
      suspiciousUserAgent,
      errorStatusCode: payload.responseStatus,
    });

    const isSuspicious =
      matches.length > 0 ||
      isKnownBlockedIp ||
      (suspiciousUserAgent && riskScore >= 35);

    return {
      isSuspicious,
      riskScore,
      suspiciousUserAgent,
      matches,
    };
  },
};
