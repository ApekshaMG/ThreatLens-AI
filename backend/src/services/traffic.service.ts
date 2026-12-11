import crypto from 'crypto';
import { Response } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import { v4 as uuidv4 } from 'uuid';
import { query, withTransaction } from '../config/database';
import {
  AlertDTO,
  IncomingTrafficPayload,
  ThreatDetectionDTO,
  TrafficLogDTO,
} from '../types';
import { notificationService } from './notification.service';
import { realtimeService } from './realtime.service';
import { settingsService } from './settings.service';
import { threatDetectionService } from './threatDetection.service';

interface TrafficRow extends RowDataPacket {
  id: number;
  request_id: string;
  source_ip: string;
  geo_country: string;
  user_agent: string;
  request_method: TrafficLogDTO['requestMethod'];
  url_accessed: string;
  query_params: string | null;
  response_status: number;
  response_time_ms: number;
  bytes_sent: number;
  is_suspicious: number;
  risk_score: number;
  request_timestamp: Date;
}

interface DetectionRow extends RowDataPacket {
  id: number;
  traffic_log_id: number;
  source_ip: string;
  threat_type: ThreatDetectionDTO['threatType'];
  severity: ThreatDetectionDTO['severity'];
  risk_score: number;
  confidence: number;
  matched_rule: string;
  matched_payload: string | null;
  mitre_tactic: string | null;
  mitigation_action: ThreatDetectionDTO['mitigationAction'];
  detected_at: Date;
}

function mapTrafficRow(row: TrafficRow, detections?: ThreatDetectionDTO[]): TrafficLogDTO {
  return {
    id: row.id,
    requestId: row.request_id,
    sourceIp: row.source_ip,
    geoCountry: row.geo_country || 'US',
    userAgent: row.user_agent,
    requestMethod: row.request_method,
    urlAccessed: row.url_accessed,
    queryParams: row.query_params,
    responseStatus: row.response_status,
    responseTimeMs: row.response_time_ms,
    bytesSent: row.bytes_sent,
    isSuspicious: Boolean(row.is_suspicious),
    riskScore: row.risk_score,
    requestTimestamp: new Date(row.request_timestamp).toISOString(),
    ...(detections ? { detections } : {}),
  };
}

function mapDetectionRow(row: DetectionRow): ThreatDetectionDTO {
  return {
    id: row.id,
    trafficLogId: row.traffic_log_id,
    sourceIp: row.source_ip,
    threatType: row.threat_type,
    severity: row.severity,
    riskScore: row.risk_score,
    confidence: Number(row.confidence),
    matchedRule: row.matched_rule,
    matchedPayload: row.matched_payload,
    mitreTactic: row.mitre_tactic,
    mitigationAction: row.mitigation_action,
    detectedAt: new Date(row.detected_at).toISOString(),
  };
}

export const trafficService = {
  addSseClient(res: Response): void {
    realtimeService.addClient(res);
  },

  async ingestTrafficLog(payload: IncomingTrafficPayload): Promise<{
    log: TrafficLogDTO;
    detections: ThreatDetectionDTO[];
    createdAlerts: AlertDTO[];
  }> {
    const { thresholds, blockedIps } = await settingsService.getAllSettings();
    const inspection = threatDetectionService.inspectRequest(payload, thresholds, blockedIps);

    const requestId = uuidv4();
    const requestTs = payload.requestTimestamp ? new Date(payload.requestTimestamp) : new Date();
    const effectiveStatus =
      inspection.riskScore >= thresholds.highRiskScoreThreshold && thresholds.autoBlockHighRisk
        ? 403
        : payload.responseStatus;
    const responseTimeMs = payload.responseTimeMs ?? 0;
    const bytesSent = payload.bytesSent ?? 0;

    const result = await withTransaction(async (conn) => {
      const [logInsert] = await conn.execute<import('mysql2/promise').ResultSetHeader>(
        `INSERT INTO TrafficLogs (
          request_id, source_ip, geo_country, user_agent, request_method,
          url_accessed, query_params, request_headers, request_body,
          response_status, response_time_ms, bytes_sent,
          is_suspicious, risk_score, request_timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          requestId,
          payload.sourceIp,
          payload.geoCountry || 'US',
          payload.userAgent.slice(0, 512),
          payload.requestMethod,
          payload.urlAccessed.slice(0, 2048),
          payload.queryParams || null,
          payload.requestHeaders ? JSON.stringify(payload.requestHeaders) : null,
          payload.requestBody || null,
          effectiveStatus,
          responseTimeMs,
          bytesSent,
          inspection.isSuspicious ? 1 : 0,
          inspection.riskScore,
          requestTs,
        ]
      );

      const trafficLogId = logInsert.insertId;
      const insertedDetections: ThreatDetectionDTO[] = [];
      const createdAlerts: AlertDTO[] = [];
      const alertByDetectionIndex = new Map<number, AlertDTO>();

      for (let idx = 0; idx < inspection.matches.length; idx += 1) {
        const match = inspection.matches[idx];
        const [detInsert] = await conn.execute<import('mysql2/promise').ResultSetHeader>(
          `INSERT INTO ThreatDetections (
            traffic_log_id, source_ip, threat_type, severity, risk_score,
            confidence, matched_rule, matched_payload, mitre_tactic,
            mitigation_action, detected_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            trafficLogId,
            payload.sourceIp,
            match.threatType,
            match.severity,
            match.riskScore,
            match.confidence,
            match.matchedRule,
            match.matchedPayload,
            match.mitreTactic,
            match.mitigationAction,
            requestTs,
          ]
        );

        const detectionDto: ThreatDetectionDTO = {
          id: detInsert.insertId,
          trafficLogId,
          sourceIp: payload.sourceIp,
          threatType: match.threatType,
          severity: match.severity,
          riskScore: match.riskScore,
          confidence: match.confidence,
          matchedRule: match.matchedRule,
          matchedPayload: match.matchedPayload,
          mitreTactic: match.mitreTactic,
          mitigationAction: match.mitigationAction,
          detectedAt: requestTs.toISOString(),
        };
        insertedDetections.push(detectionDto);

        if (match.severity === 'HIGH' || match.severity === 'CRITICAL' || match.riskScore >= 70) {
          const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
          const alertCode = `ALT-${new Date().getFullYear()}-${String(detInsert.insertId).padStart(4, '0')}-${suffix}`;
          const [alertInsert] = await conn.execute<import('mysql2/promise').ResultSetHeader>(
            `INSERT INTO Alerts (
              alert_code, threat_detection_id, title, description, threat_type,
              severity, status, source_ip, target_endpoint, risk_score
            ) VALUES (?, ?, ?, ?, ?, ?, 'OPEN', ?, ?, ?)`,
            [
              alertCode,
              detInsert.insertId,
              match.title.slice(0, 200),
              match.description,
              match.threatType,
              match.severity,
              payload.sourceIp,
              payload.urlAccessed.slice(0, 512),
              match.riskScore,
            ]
          );

          const alertDto: AlertDTO = {
            id: alertInsert.insertId,
            alertCode,
            threatDetectionId: detInsert.insertId,
            title: match.title,
            description: match.description,
            threatType: match.threatType,
            severity: match.severity,
            status: 'OPEN',
            sourceIp: payload.sourceIp,
            targetEndpoint: payload.urlAccessed,
            riskScore: match.riskScore,
            assignedTo: null,
            assignedToName: null,
            resolutionNotes: null,
            acknowledgedAt: null,
            resolvedAt: null,
            createdAt: new Date().toISOString(),
          };
          createdAlerts.push(alertDto);
          alertByDetectionIndex.set(idx, alertDto);
        }
      }

      const logDto: TrafficLogDTO = {
        id: trafficLogId,
        requestId,
        sourceIp: payload.sourceIp,
        geoCountry: payload.geoCountry || 'US',
        userAgent: payload.userAgent,
        requestMethod: payload.requestMethod,
        urlAccessed: payload.urlAccessed,
        queryParams: payload.queryParams || null,
        responseStatus: effectiveStatus,
        responseTimeMs,
        bytesSent,
        isSuspicious: inspection.isSuspicious,
        riskScore: inspection.riskScore,
        requestTimestamp: requestTs.toISOString(),
        detections: insertedDetections,
      };

      return { log: logDto, detections: insertedDetections, createdAlerts, alertByDetectionIndex };
    });

    if (thresholds.enableRealtimeStream) {
      realtimeService.broadcast('traffic', result.log);
      for (const det of result.detections) {
        realtimeService.broadcast('detection', det);
      }
      for (const alert of result.createdAlerts) {
        realtimeService.broadcast('alert', alert);
      }
    }

    // Dispatch Email & Slack notifications asynchronously for qualifying detections
    for (let idx = 0; idx < inspection.matches.length; idx += 1) {
      const match = inspection.matches[idx];
      const alert = result.alertByDetectionIndex.get(idx);
      void notificationService.dispatchForDetection({
        match,
        sourceIp: payload.sourceIp,
        endpoint: payload.urlAccessed,
        alert,
      });
    }

    return {
      log: result.log,
      detections: result.detections,
      createdAlerts: result.createdAlerts,
    };
  },

  async listTrafficLogs(filters: {
    search?: string;
    method?: string;
    status?: number;
    suspiciousOnly?: boolean;
    minRiskScore?: number;
    page?: number;
    limit?: number;
  }): Promise<{ items: TrafficLogDTO[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 25));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.search) {
      const pattern = `%${filters.search.trim()}%`;
      conditions.push('(source_ip LIKE ? OR url_accessed LIKE ? OR user_agent LIKE ? OR query_params LIKE ?)');
      params.push(pattern, pattern, pattern, pattern);
    }

    if (filters.method && filters.method !== 'ALL') {
      conditions.push('request_method = ?');
      params.push(filters.method);
    }

    if (filters.status) {
      conditions.push('response_status = ?');
      params.push(filters.status);
    }

    if (filters.suspiciousOnly) {
      conditions.push('is_suspicious = 1');
    }

    if (typeof filters.minRiskScore === 'number' && filters.minRiskScore > 0) {
      conditions.push('risk_score >= ?');
      params.push(filters.minRiskScore);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRows = await query<(RowDataPacket & { total: number })[]>(
      `SELECT COUNT(*) AS total FROM TrafficLogs ${whereClause}`,
      params
    );
    const total = Number(countRows[0]?.total || 0);

    const rows = await query<TrafficRow[]>(
      `SELECT id, request_id, source_ip, geo_country, user_agent, request_method,
              url_accessed, query_params, response_status, response_time_ms,
              bytes_sent, is_suspicious, risk_score, request_timestamp
       FROM TrafficLogs
       ${whereClause}
       ORDER BY request_timestamp DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    if (rows.length === 0) {
      return { items: [], total, page, limit };
    }

    const logIds = rows.map((r) => r.id);
    const placeholders = logIds.map(() => '?').join(',');
    const detectionRows = await query<DetectionRow[]>(
      `SELECT * FROM ThreatDetections WHERE traffic_log_id IN (${placeholders}) ORDER BY risk_score DESC`,
      logIds
    );

    const detectionsByLogId = new Map<number, ThreatDetectionDTO[]>();
    for (const det of detectionRows) {
      const existing = detectionsByLogId.get(det.traffic_log_id) || [];
      existing.push(mapDetectionRow(det));
      detectionsByLogId.set(det.traffic_log_id, existing);
    }

    const items = rows.map((row) => mapTrafficRow(row, detectionsByLogId.get(row.id) || []));
    return { items, total, page, limit };
  },
};
