import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '../config/database';
import { AppError } from '../middleware/error.middleware';
import { AlertDTO, AlertStatus, AlertThreatType, SeverityLevel } from '../types';

interface AlertRow extends RowDataPacket {
  id: number;
  alert_code: string;
  threat_detection_id: number | null;
  title: string;
  description: string;
  threat_type: AlertThreatType;
  severity: SeverityLevel;
  status: AlertStatus;
  source_ip: string;
  target_endpoint: string;
  risk_score: number;
  assigned_to: number | null;
  assigned_to_name: string | null;
  resolution_notes: string | null;
  acknowledged_at: Date | null;
  resolved_at: Date | null;
  created_at: Date;
}

function mapAlertRow(row: AlertRow): AlertDTO {
  return {
    id: row.id,
    alertCode: row.alert_code,
    threatDetectionId: row.threat_detection_id,
    title: row.title,
    description: row.description,
    threatType: row.threat_type,
    severity: row.severity,
    status: row.status,
    sourceIp: row.source_ip,
    targetEndpoint: row.target_endpoint,
    riskScore: row.risk_score,
    assignedTo: row.assigned_to,
    assignedToName: row.assigned_to_name,
    resolutionNotes: row.resolution_notes,
    acknowledgedAt: row.acknowledged_at ? new Date(row.acknowledged_at).toISOString() : null,
    resolvedAt: row.resolved_at ? new Date(row.resolved_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export const alertService = {
  async listAlerts(filters: {
    status?: string;
    severity?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    items: AlertDTO[];
    total: number;
    countsByStatus: Record<AlertStatus, number>;
  }> {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 25));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.status && filters.status !== 'ALL') {
      conditions.push('a.status = ?');
      params.push(filters.status);
    }

    if (filters.severity && filters.severity !== 'ALL') {
      conditions.push('a.severity = ?');
      params.push(filters.severity);
    }

    if (filters.search) {
      const pattern = `%${filters.search.trim()}%`;
      conditions.push('(a.title LIKE ? OR a.source_ip LIKE ? OR a.alert_code LIKE ? OR a.target_endpoint LIKE ?)');
      params.push(pattern, pattern, pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRows = await query<(RowDataPacket & { total: number })[]>(
      `SELECT COUNT(*) AS total FROM Alerts a ${whereClause}`,
      params
    );

    const statusRows = await query<(RowDataPacket & { status: AlertStatus; cnt: number })[]>(
      'SELECT status, COUNT(*) AS cnt FROM Alerts GROUP BY status'
    );

    const countsByStatus: Record<AlertStatus, number> = {
      OPEN: 0,
      INVESTIGATING: 0,
      RESOLVED: 0,
      FALSE_POSITIVE: 0,
    };
    for (const row of statusRows) {
      countsByStatus[row.status] = Number(row.cnt);
    }

    const rows = await query<AlertRow[]>(
      `SELECT a.*, u.full_name AS assigned_to_name
       FROM Alerts a
       LEFT JOIN Users u ON u.id = a.assigned_to
       ${whereClause}
       ORDER BY FIELD(a.severity, 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'), a.created_at DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    return {
      items: rows.map(mapAlertRow),
      total: Number(countRows[0]?.total || 0),
      countsByStatus,
    };
  },

  async updateAlert(
    alertId: number,
    updates: {
      status?: AlertStatus;
      resolutionNotes?: string;
      assignedTo?: number | null;
    },
    actorUserId?: number
  ): Promise<AlertDTO> {
    const existingRows = await query<AlertRow[]>(
      'SELECT * FROM Alerts WHERE id = ? LIMIT 1',
      [alertId]
    );

    if (existingRows.length === 0) {
      throw new AppError('Alert not found.', 404);
    }

    const nextStatus = updates.status ?? existingRows[0].status;
    const ackClause =
      nextStatus === 'INVESTIGATING' && !existingRows[0].acknowledged_at
        ? 'NOW()'
        : 'acknowledged_at';
    const resolvedClause =
      nextStatus === 'RESOLVED' || nextStatus === 'FALSE_POSITIVE'
        ? 'NOW()'
        : 'NULL';

    await execute(
      `UPDATE Alerts
       SET status = ?,
           resolution_notes = COALESCE(?, resolution_notes),
           assigned_to = COALESCE(?, assigned_to),
           acknowledged_at = ${ackClause},
           resolved_at = ${resolvedClause}
       WHERE id = ?`,
      [
        nextStatus,
        updates.resolutionNotes ?? null,
        updates.assignedTo !== undefined ? updates.assignedTo : actorUserId ?? null,
        alertId,
      ]
    );

    const updatedRows = await query<AlertRow[]>(
      `SELECT a.*, u.full_name AS assigned_to_name
       FROM Alerts a
       LEFT JOIN Users u ON u.id = a.assigned_to
       WHERE a.id = ? LIMIT 1`,
      [alertId]
    );

    return mapAlertRow(updatedRows[0]);
  },
};
