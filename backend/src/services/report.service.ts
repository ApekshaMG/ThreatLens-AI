import crypto from 'crypto';
import { RowDataPacket } from 'mysql2/promise';
import PDFDocument from 'pdfkit';
import { execute, query } from '../config/database';
import { AppError } from '../middleware/error.middleware';
import { ReportDTO, ReportType, ThreatType } from '../types';
import { THREAT_LABELS } from '../utils/riskScoring';

interface ReportRow extends RowDataPacket {
  id: number;
  report_code: string;
  title: string;
  report_type: ReportType;
  period_start: Date;
  period_end: Date;
  total_requests: number;
  suspicious_count: number;
  critical_alerts: number;
  avg_risk_score: number;
  summary: string;
  findings_json: string | Record<string, unknown>;
  generated_by: number | null;
  generated_by_name: string | null;
  format: 'JSON' | 'CSV' | 'PDF';
  created_at: Date;
}

function mapReportRow(row: ReportRow): ReportDTO {
  let findings: Record<string, unknown> = {};
  if (typeof row.findings_json === 'string') {
    try {
      findings = JSON.parse(row.findings_json);
    } catch {
      findings = {};
    }
  } else if (row.findings_json) {
    findings = row.findings_json;
  }

  return {
    id: row.id,
    reportCode: row.report_code,
    title: row.title,
    reportType: row.report_type,
    periodStart: new Date(row.period_start).toISOString(),
    periodEnd: new Date(row.period_end).toISOString(),
    totalRequests: row.total_requests,
    suspiciousCount: row.suspicious_count,
    criticalAlerts: row.critical_alerts,
    avgRiskScore: Number(row.avg_risk_score),
    summary: row.summary,
    findings,
    generatedBy: row.generated_by,
    generatedByName: row.generated_by_name,
    format: row.format,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function buildRecommendations(topThreat: ThreatType, reportType: ReportType): string[] {
  const base = [
    `Tighten WAF inspection rules and input validation for ${THREAT_LABELS[topThreat] || topThreat} vectors`,
    'Review high-risk source IPs in Security Alerts and enforce automated edge blocklisting',
    'Audit authentication rate thresholds and verify Slack/Email alert escalation latency',
  ];

  if (reportType === 'SECURITY_ASSESSMENT') {
    base.push('Conduct parameterized query & CSP header verification across all exposed API routes');
  } else if (reportType === 'EXECUTIVE_SUMMARY') {
    base.push('Track weekly mean-time-to-detect (MTTD) and mitigation rate against SOC KPI targets');
  } else if (reportType === 'COMPLIANCE_SOC2') {
    base.push('Archive incident triage audit logs and resolution notes for quarterly SOC2 evidence review');
  }

  return base;
}

async function getReportById(reportId: number): Promise<ReportDTO> {
  const rows = await query<ReportRow[]>(
    `SELECT r.*, u.full_name AS generated_by_name
     FROM Reports r
     LEFT JOIN Users u ON u.id = r.generated_by
     WHERE r.id = ? LIMIT 1`,
    [reportId]
  );
  if (rows.length === 0) {
    throw new AppError('Report not found.', 404);
  }
  return mapReportRow(rows[0]);
}

export const reportService = {
  async listReports(): Promise<ReportDTO[]> {
    const rows = await query<ReportRow[]>(
      `SELECT r.*, u.full_name AS generated_by_name
       FROM Reports r
       LEFT JOIN Users u ON u.id = r.generated_by
       ORDER BY r.created_at DESC
       LIMIT 50`
    );
    return rows.map(mapReportRow);
  },

  async generateReport(input: {
    title: string;
    reportType: ReportType;
    hoursBack?: number;
    format?: 'JSON' | 'CSV' | 'PDF';
    userId?: number;
  }): Promise<ReportDTO> {
    const hoursBack = Math.min(720, Math.max(1, input.hoursBack || 24));
    const periodEnd = new Date();
    const periodStart = new Date(periodEnd.getTime() - hoursBack * 3600 * 1000);

    const [trafficAgg] = await query<(RowDataPacket & {
      total_requests: number;
      suspicious_count: number;
      avg_risk_score: number;
    })[]>(
      `SELECT
        COUNT(*) AS total_requests,
        SUM(CASE WHEN is_suspicious = 1 THEN 1 ELSE 0 END) AS suspicious_count,
        COALESCE(ROUND(AVG(CASE WHEN is_suspicious = 1 THEN risk_score ELSE NULL END), 2), 0) AS avg_risk_score
      FROM TrafficLogs
      WHERE request_timestamp >= ?`,
      [periodStart]
    );

    const [alertAgg] = await query<(RowDataPacket & {
      critical_alerts: number;
    })[]>(
      `SELECT COUNT(*) AS critical_alerts
       FROM Alerts
       WHERE severity = 'CRITICAL' AND created_at >= ?`,
      [periodStart]
    );

    const [mitigationAgg] = await query<(RowDataPacket & {
      total_detections: number;
      mitigated_detections: number;
    })[]>(
      `SELECT
        COUNT(*) AS total_detections,
        SUM(CASE WHEN mitigation_action IN ('BLOCKED', 'RATE_LIMITED') THEN 1 ELSE 0 END) AS mitigated_detections
      FROM ThreatDetections
      WHERE detected_at >= ?`,
      [periodStart]
    );

    const topThreats = await query<(RowDataPacket & {
      threat_type: ThreatType;
      cnt: number;
      avg_risk: number;
    })[]>(
      `SELECT threat_type, COUNT(*) AS cnt, ROUND(AVG(risk_score), 1) AS avg_risk
       FROM ThreatDetections
       WHERE detected_at >= ?
       GROUP BY threat_type
       ORDER BY cnt DESC
       LIMIT 7`,
      [periodStart]
    );

    const topThreat = topThreats[0]?.threat_type || 'SQL_INJECTION';
    const totalRequests = Number(trafficAgg?.total_requests || 0);
    const suspiciousCount = Number(trafficAgg?.suspicious_count || 0);
    const criticalAlerts = Number(alertAgg?.critical_alerts || 0);
    const avgRiskScore = Number(trafficAgg?.avg_risk_score || 0);
    const totalDetections = Number(mitigationAgg?.total_detections || 0);
    const mitigatedDetections = Number(mitigationAgg?.mitigated_detections || 0);
    const mitigationRate =
      totalDetections > 0
        ? `${((mitigatedDetections / totalDetections) * 100).toFixed(1)}%`
        : '100.0%';

    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const reportCode = `RPT-${new Date().getFullYear()}-${suffix}`;
    const summary = `${input.reportType.replace(/_/g, ' ')} over the past ${hoursBack}h captured ${totalRequests} HTTP requests, flagging ${suspiciousCount} suspicious events, ${totalDetections} threat detections, and ${criticalAlerts} critical alerts. Mitigation rate: ${mitigationRate}. Primary vector: ${THREAT_LABELS[topThreat] || topThreat}.`;

    const findings = {
      topThreat,
      totalDetections,
      mitigatedDetections,
      mitigationRate,
      topThreatBreakdown: topThreats.map((t) => ({
        threatType: t.threat_type,
        label: THREAT_LABELS[t.threat_type] || t.threat_type,
        count: Number(t.cnt),
        avgRiskScore: Number(t.avg_risk),
      })),
      recommendations: buildRecommendations(topThreat, input.reportType),
    };

    const result = await execute(
      `INSERT INTO Reports (
        report_code, title, report_type, period_start, period_end,
        total_requests, suspicious_count, critical_alerts, avg_risk_score,
        summary, findings_json, generated_by, format
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        reportCode,
        input.title.trim(),
        input.reportType,
        periodStart,
        periodEnd,
        totalRequests,
        suspiciousCount,
        criticalAlerts,
        avgRiskScore,
        summary,
        JSON.stringify(findings),
        input.userId ?? null,
        input.format || 'JSON',
      ]
    );

    return getReportById(result.insertId);
  },

  async exportReportCsv(reportId: number): Promise<{ filename: string; content: string }> {
    const report = await getReportById(reportId);
    const header =
      'ReportCode,Title,Type,PeriodStart,PeriodEnd,TotalRequests,SuspiciousCount,CriticalAlerts,AvgRiskScore,MitigationRate';
    const csvRow = [
      report.reportCode,
      `"${report.title.replace(/"/g, '""')}"`,
      report.reportType,
      report.periodStart,
      report.periodEnd,
      report.totalRequests,
      report.suspiciousCount,
      report.criticalAlerts,
      report.avgRiskScore,
      String(report.findings?.mitigationRate || '100.0%'),
    ].join(',');

    return {
      filename: `${report.reportCode}.csv`,
      content: `${header}\n${csvRow}\n`,
    };
  },

  async exportReportJson(reportId: number): Promise<{ filename: string; content: string }> {
    const report = await getReportById(reportId);
    return {
      filename: `${report.reportCode}.json`,
      content: JSON.stringify(report, null, 2),
    };
  },

  async exportReportPdf(reportId: number): Promise<{ filename: string; buffer: Buffer }> {
    const report = await getReportById(reportId);

    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ margin: 48, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Uint8Array) => chunks.push(Buffer.from(chunk)));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header Banner
      doc.rect(0, 0, doc.page.width, 92).fill('#080e1a');
      doc
        .fillColor('#22d3ee')
        .fontSize(20)
        .font('Helvetica-Bold')
        .text('THREATLENS AI', 48, 28);
      doc
        .fillColor('#cbd5e1')
        .fontSize(10)
        .font('Helvetica')
        .text('Enterprise Web Application Threat Intelligence Report', 48, 54);
      doc
        .fillColor('#94a3b8')
        .fontSize(10)
        .text(`${report.reportCode} • ${report.reportType}`, 48, 70);

      doc.moveDown(3);
      doc.fillColor('#0f172a').fontSize(16).font('Helvetica-Bold').text(report.title, 48, 114);
      doc
        .fontSize(9.5)
        .font('Helvetica')
        .fillColor('#475569')
        .text(
          `Period: ${new Date(report.periodStart).toUTCString()} to ${new Date(report.periodEnd).toUTCString()}`,
          48,
          136
        );
      if (report.generatedByName) {
        doc.text(`Generated By: ${report.generatedByName}`, 48, 150);
      }

      // Executive Summary
      doc.moveDown(1.5);
      doc.fillColor('#0f172a').fontSize(12).font('Helvetica-Bold').text('Executive Summary');
      doc.moveDown(0.4);
      doc.fillColor('#334155').fontSize(10).font('Helvetica').text(report.summary, {
        lineGap: 3,
      });

      // Key Metrics Grid
      doc.moveDown(1.2);
      doc.fillColor('#0f172a').fontSize(12).font('Helvetica-Bold').text('Telemetry Metrics');
      doc.moveDown(0.5);

      const metrics = [
        ['Total Requests Inspected', report.totalRequests.toLocaleString()],
        ['Suspicious Requests Flagged', report.suspiciousCount.toLocaleString()],
        ['Critical Alerts Triggered', String(report.criticalAlerts)],
        ['Average Threat Risk Score', `${report.avgRiskScore} / 100`],
        ['Mitigation Rate', String(report.findings?.mitigationRate || '100.0%')],
      ];

      metrics.forEach(([label, val]) => {
        doc
          .fontSize(10)
          .font('Helvetica-Bold')
          .fillColor('#1e293b')
          .text(`${label}: `, { continued: true })
          .font('Helvetica')
          .fillColor('#0f172a')
          .text(val);
      });

      // Breakdown Table
      const breakdown = Array.isArray(report.findings?.topThreatBreakdown)
        ? (report.findings.topThreatBreakdown as Array<{
            label: string;
            count: number;
            avgRiskScore: number;
          }>)
        : [];

      if (breakdown.length > 0) {
        doc.moveDown(1.2);
        doc
          .fillColor('#0f172a')
          .fontSize(12)
          .font('Helvetica-Bold')
          .text('Detected Threat Vector Breakdown');
        doc.moveDown(0.4);

        breakdown.forEach((item) => {
          doc
            .fontSize(10)
            .font('Helvetica')
            .fillColor('#334155')
            .text(`• ${item.label}: ${item.count} detections (Avg Risk: ${item.avgRiskScore}/100)`);
        });
      }

      // Recommendations
      const recs = Array.isArray(report.findings?.recommendations)
        ? (report.findings.recommendations as string[])
        : [];
      if (recs.length > 0) {
        doc.moveDown(1.2);
        doc
          .fillColor('#0f172a')
          .fontSize(12)
          .font('Helvetica-Bold')
          .text('Recommended SOC Mitigations');
        doc.moveDown(0.4);
        recs.forEach((rec, idx) => {
          doc
            .fontSize(10)
            .font('Helvetica')
            .fillColor('#334155')
            .text(`${idx + 1}. ${rec}`, { lineGap: 2 });
        });
      }

      doc
        .fontSize(8.5)
        .fillColor('#64748b')
        .text(
          `ThreatLens AI Confidential SOC Report • Generated ${new Date(report.createdAt).toISOString()}`,
          48,
          doc.page.height - 48
        );

      doc.end();
    });

    return {
      filename: `${report.reportCode}.pdf`,
      buffer,
    };
  },
};
