import { RowDataPacket } from 'mysql2/promise';
import { query } from '../config/database';
import { DashboardSummaryDTO, SeverityLevel, ThreatType } from '../types';
import { deriveSecurityStatus, THREAT_LABELS } from '../utils/riskScoring';
import { alertService } from './alert.service';
import { settingsService } from './settings.service';
import { trafficService } from './traffic.service';

export const analyticsService = {
  async getDashboardSummary(): Promise<DashboardSummaryDTO> {
    const [kpiRow] = await query<(RowDataPacket & {
      total_requests: number;
      suspicious_requests: number;
      high_risk_ips: number;
      avg_risk_score: number;
    })[]>(
      `SELECT
        COUNT(*) AS total_requests,
        SUM(CASE WHEN is_suspicious = 1 THEN 1 ELSE 0 END) AS suspicious_requests,
        COUNT(DISTINCT CASE WHEN risk_score >= 70 THEN source_ip END) AS high_risk_ips,
        COALESCE(ROUND(AVG(CASE WHEN is_suspicious = 1 THEN risk_score ELSE NULL END), 1), 12) AS avg_risk_score
      FROM TrafficLogs`
    );

    const [attackCountRow] = await query<(RowDataPacket & {
      detected_attacks: number;
    })[]>('SELECT COUNT(*) AS detected_attacks FROM ThreatDetections');

    const [criticalAlertRow] = await query<(RowDataPacket & {
      open_critical: number;
    })[]>(
      `SELECT COUNT(*) AS open_critical FROM Alerts WHERE severity = 'CRITICAL' AND status IN ('OPEN', 'INVESTIGATING')`
    );

    const totalRequests = Number(kpiRow?.total_requests || 0);
    const suspiciousRequests = Number(kpiRow?.suspicious_requests || 0);
    const highRiskIps = Number(kpiRow?.high_risk_ips || 0);
    const detectedAttacks = Number(attackCountRow?.detected_attacks || 0);
    const threatScore = Math.min(100, Math.round(Number(kpiRow?.avg_risk_score || 0)));
    const openCritical = Number(criticalAlertRow?.open_critical || 0);
    const suspiciousRatePercent =
      totalRequests > 0 ? Number(((suspiciousRequests / totalRequests) * 100).toFixed(1)) : 0;

    // Attack Trends grouped by hour over last 24h
    const trendRows = await query<(RowDataPacket & {
      bucket: string;
      total_requests: number;
      suspicious_requests: number;
      blocked_attacks: number;
    })[]>(
      `SELECT
        DATE_FORMAT(request_timestamp, '%H:00') AS bucket,
        COUNT(*) AS total_requests,
        SUM(CASE WHEN is_suspicious = 1 THEN 1 ELSE 0 END) AS suspicious_requests,
        SUM(CASE WHEN response_status IN (403, 429) THEN 1 ELSE 0 END) AS blocked_attacks
      FROM TrafficLogs
      WHERE request_timestamp >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
      GROUP BY DATE_FORMAT(request_timestamp, '%Y-%m-%d %H:00'), DATE_FORMAT(request_timestamp, '%H:00')
      ORDER BY MIN(request_timestamp) ASC`
    );

    // Threat Distribution Pie
    const distRows = await query<(RowDataPacket & {
      threat_type: ThreatType;
      cnt: number;
    })[]>(
      `SELECT threat_type, COUNT(*) AS cnt
       FROM ThreatDetections
       GROUP BY threat_type
       ORDER BY cnt DESC`
    );

    const totalDetectionsForDist = distRows.reduce((acc, r) => acc + Number(r.cnt), 0) || 1;
    const threatDistribution = distRows.map((r) => ({
      threatType: r.threat_type,
      label: THREAT_LABELS[r.threat_type] || r.threat_type,
      count: Number(r.cnt),
      percentage: Number(((Number(r.cnt) / totalDetectionsForDist) * 100).toFixed(1)),
    }));

    // Top Attack Sources
    const blockedIps = await settingsService.getBlockedIps();
    const topIpRows = await query<(RowDataPacket & {
      source_ip: string;
      geo_country: string;
      attack_count: number;
      max_risk_score: number;
      primary_threat: ThreatType;
    })[]>(
      `SELECT
        td.source_ip,
        COALESCE(MAX(tl.geo_country), 'US') AS geo_country,
        COUNT(*) AS attack_count,
        MAX(td.risk_score) AS max_risk_score,
        SUBSTRING_INDEX(GROUP_CONCAT(td.threat_type ORDER BY td.risk_score DESC), ',', 1) AS primary_threat
      FROM ThreatDetections td
      LEFT JOIN TrafficLogs tl ON tl.id = td.traffic_log_id
      GROUP BY td.source_ip
      ORDER BY attack_count DESC, max_risk_score DESC
      LIMIT 8`
    );

    const topAttackSources = topIpRows.map((row) => ({
      sourceIp: row.source_ip,
      geoCountry: row.geo_country,
      attackCount: Number(row.attack_count),
      maxRiskScore: Number(row.max_risk_score),
      primaryThreat: row.primary_threat,
      isBlocked: blockedIps.includes(row.source_ip),
    }));

    const recentAlertsResult = await alertService.listAlerts({ limit: 5, page: 1 });
    const recentTrafficResult = await trafficService.listTrafficLogs({ limit: 8, page: 1 });

    return {
      kpis: {
        totalRequests,
        suspiciousRequests,
        highRiskIps,
        detectedAttacks,
        threatScore,
        securityStatus: deriveSecurityStatus(threatScore, openCritical),
        suspiciousRatePercent,
      },
      attackTrends: trendRows.map((r) => ({
        bucket: r.bucket,
        totalRequests: Number(r.total_requests),
        suspiciousRequests: Number(r.suspicious_requests),
        blockedAttacks: Number(r.blocked_attacks),
      })),
      threatDistribution,
      topAttackSources,
      recentAlerts: recentAlertsResult.items,
      recentTraffic: recentTrafficResult.items,
    };
  },

  async getThreatAnalytics() {
    const dashboard = await this.getDashboardSummary();

    const severityRows = await query<(RowDataPacket & {
      severity: SeverityLevel;
      cnt: number;
      avg_score: number;
    })[]>(
      `SELECT severity, COUNT(*) AS cnt, ROUND(AVG(risk_score), 1) AS avg_score
       FROM ThreatDetections
       GROUP BY severity`
    );

    const categoryStatsRows = await query<(RowDataPacket & {
      threat_type: ThreatType;
      cnt: number;
      avg_risk: number;
      max_risk: number;
      blocked_count: number;
    })[]>(
      `SELECT
        threat_type,
        COUNT(*) AS cnt,
        ROUND(AVG(risk_score), 1) AS avg_risk,
        MAX(risk_score) AS max_risk,
        SUM(CASE WHEN mitigation_action = 'BLOCKED' THEN 1 ELSE 0 END) AS blocked_count
      FROM ThreatDetections
      GROUP BY threat_type
      ORDER BY cnt DESC`
    );

    const heatmapRows = await query<(RowDataPacket & {
      day_of_week: number;
      hour_of_day: number;
      avg_risk: number;
      event_count: number;
    })[]>(
      `SELECT
        DAYOFWEEK(detected_at) - 1 AS day_of_week,
        HOUR(detected_at) AS hour_of_day,
        ROUND(AVG(risk_score), 0) AS avg_risk,
        COUNT(*) AS event_count
      FROM ThreatDetections
      GROUP BY DAYOFWEEK(detected_at) - 1, HOUR(detected_at)`
    );

    const timelineRows = await query<(RowDataPacket & {
      id: number;
      source_ip: string;
      threat_type: ThreatType;
      severity: SeverityLevel;
      risk_score: number;
      confidence: number;
      matched_rule: string;
      matched_payload: string | null;
      mitre_tactic: string | null;
      mitigation_action: string;
      detected_at: Date;
      url_accessed: string;
    })[]>(
      `SELECT td.id, td.source_ip, td.threat_type, td.severity, td.risk_score,
              td.confidence, td.matched_rule, td.matched_payload, td.mitre_tactic,
              td.mitigation_action, td.detected_at, tl.url_accessed
       FROM ThreatDetections td
       JOIN TrafficLogs tl ON tl.id = td.traffic_log_id
       ORDER BY td.detected_at DESC
       LIMIT 30`
    );

    return {
      kpis: dashboard.kpis,
      attackTrends: dashboard.attackTrends,
      threatDistribution: dashboard.threatDistribution,
      topAttackSources: dashboard.topAttackSources,
      severityBreakdown: severityRows.map((r) => ({
        severity: r.severity,
        count: Number(r.cnt),
        avgScore: Number(r.avg_score),
      })),
      threatCategories: categoryStatsRows.map((r) => ({
        threatType: r.threat_type,
        label: THREAT_LABELS[r.threat_type] || r.threat_type,
        count: Number(r.cnt),
        avgRiskScore: Number(r.avg_risk),
        maxRiskScore: Number(r.max_risk),
        blockedCount: Number(r.blocked_count),
      })),
      riskHeatmap: heatmapRows.map((r) => ({
        dayOfWeek: Number(r.day_of_week),
        hourOfDay: Number(r.hour_of_day),
        avgRisk: Number(r.avg_risk),
        eventCount: Number(r.event_count),
      })),
      threatTimeline: timelineRows.map((r) => ({
        id: r.id,
        sourceIp: r.source_ip,
        threatType: r.threat_type,
        label: THREAT_LABELS[r.threat_type] || r.threat_type,
        severity: r.severity,
        riskScore: Number(r.risk_score),
        confidence: Number(r.confidence),
        matchedRule: r.matched_rule,
        matchedPayload: r.matched_payload,
        mitreTactic: r.mitre_tactic,
        mitigationAction: r.mitigation_action,
        urlAccessed: r.url_accessed,
        detectedAt: new Date(r.detected_at).toISOString(),
      })),
    };
  },
};
