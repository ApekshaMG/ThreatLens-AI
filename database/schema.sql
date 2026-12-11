-- ============================================================================
-- ThreatLens AI - Enterprise Web Application Threat Intelligence Platform
-- MySQL 8.0+ Database Schema
-- ============================================================================

CREATE DATABASE IF NOT EXISTS threatlens_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE threatlens_ai;

-- ----------------------------------------------------------------------------
-- 1. Users Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS Users (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name       VARCHAR(120) NOT NULL,
  email           VARCHAR(191) NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  role            ENUM('ADMIN', 'SOC_ANALYST', 'VIEWER') NOT NULL DEFAULT 'SOC_ANALYST',
  organization    VARCHAR(120) DEFAULT 'ThreatLens SOC',
  avatar_color    VARCHAR(32) DEFAULT '#06b6d4',
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at   DATETIME NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. TrafficLogs Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS TrafficLogs (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id        CHAR(36) NOT NULL,
  source_ip         VARCHAR(45) NOT NULL,
  geo_country       VARCHAR(8) DEFAULT 'US',
  user_agent        VARCHAR(512) NOT NULL,
  request_method    ENUM('GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS') NOT NULL DEFAULT 'GET',
  url_accessed      VARCHAR(2048) NOT NULL,
  query_params      TEXT NULL,
  request_headers   JSON NULL,
  request_body      TEXT NULL,
  response_status   SMALLINT UNSIGNED NOT NULL,
  response_time_ms  INT UNSIGNED NOT NULL DEFAULT 0,
  bytes_sent        INT UNSIGNED NOT NULL DEFAULT 0,
  is_suspicious     TINYINT(1) NOT NULL DEFAULT 0,
  risk_score        TINYINT UNSIGNED NOT NULL DEFAULT 0,
  request_timestamp DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_traffic_request_id (request_id),
  KEY idx_traffic_timestamp (request_timestamp),
  KEY idx_traffic_source_ip (source_ip),
  KEY idx_traffic_suspicious (is_suspicious),
  KEY idx_traffic_status (response_status),
  KEY idx_traffic_risk_score (risk_score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. ThreatDetections Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ThreatDetections (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  traffic_log_id    BIGINT UNSIGNED NOT NULL,
  source_ip         VARCHAR(45) NOT NULL,
  threat_type       ENUM(
                      'SQL_INJECTION',
                      'XSS',
                      'BRUTE_FORCE',
                      'EXCESSIVE_REQUESTS',
                      'DIRECTORY_TRAVERSAL',
                      'COMMAND_INJECTION',
                      'SUSPICIOUS_QUERY_PARAMS'
                    ) NOT NULL,
  severity          ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL,
  risk_score        TINYINT UNSIGNED NOT NULL,
  confidence        DECIMAL(5,2) NOT NULL DEFAULT 90.00,
  matched_rule      VARCHAR(160) NOT NULL,
  matched_payload   TEXT NULL,
  mitre_tactic      VARCHAR(120) NULL,
  mitigation_action ENUM('LOGGED', 'FLAGGED', 'RATE_LIMITED', 'BLOCKED') NOT NULL DEFAULT 'FLAGGED',
  detected_at       DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_detections_traffic_id (traffic_log_id),
  KEY idx_detections_type (threat_type),
  KEY idx_detections_severity (severity),
  KEY idx_detections_ip (source_ip),
  KEY idx_detections_detected_at (detected_at),
  CONSTRAINT fk_detections_traffic_log
    FOREIGN KEY (traffic_log_id) REFERENCES TrafficLogs(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Alerts Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS Alerts (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  alert_code          VARCHAR(32) NOT NULL,
  threat_detection_id BIGINT UNSIGNED NULL,
  title               VARCHAR(200) NOT NULL,
  description         TEXT NOT NULL,
  threat_type         ENUM(
                        'SQL_INJECTION',
                        'XSS',
                        'BRUTE_FORCE',
                        'EXCESSIVE_REQUESTS',
                        'DIRECTORY_TRAVERSAL',
                        'COMMAND_INJECTION',
                        'SUSPICIOUS_QUERY_PARAMS',
                        'ANOMALY'
                      ) NOT NULL,
  severity            ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL,
  status              ENUM('OPEN', 'INVESTIGATING', 'RESOLVED', 'FALSE_POSITIVE') NOT NULL DEFAULT 'OPEN',
  source_ip           VARCHAR(45) NOT NULL,
  target_endpoint     VARCHAR(512) NOT NULL,
  risk_score          TINYINT UNSIGNED NOT NULL DEFAULT 0,
  assigned_to         BIGINT UNSIGNED NULL,
  resolution_notes    TEXT NULL,
  acknowledged_at     DATETIME NULL,
  resolved_at         DATETIME NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_alerts_code (alert_code),
  KEY idx_alerts_status (status),
  KEY idx_alerts_severity (severity),
  KEY idx_alerts_source_ip (source_ip),
  KEY idx_alerts_created_at (created_at),
  CONSTRAINT fk_alerts_detection
    FOREIGN KEY (threat_detection_id) REFERENCES ThreatDetections(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_alerts_assigned_user
    FOREIGN KEY (assigned_to) REFERENCES Users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Reports Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS Reports (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  report_code       VARCHAR(32) NOT NULL,
  title             VARCHAR(200) NOT NULL,
  report_type       ENUM('EXECUTIVE_SUMMARY', 'SECURITY_ASSESSMENT', 'INCIDENT_AUDIT', 'THREAT_INTELLIGENCE', 'COMPLIANCE_SOC2') NOT NULL,
  period_start      DATETIME NOT NULL,
  period_end        DATETIME NOT NULL,
  total_requests    INT UNSIGNED NOT NULL DEFAULT 0,
  suspicious_count  INT UNSIGNED NOT NULL DEFAULT 0,
  critical_alerts   INT UNSIGNED NOT NULL DEFAULT 0,
  avg_risk_score    DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  summary           TEXT NOT NULL,
  findings_json     JSON NOT NULL,
  generated_by      BIGINT UNSIGNED NULL,
  format            ENUM('JSON', 'CSV', 'PDF') NOT NULL DEFAULT 'JSON',
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reports_code (report_code),
  KEY idx_reports_type (report_type),
  KEY idx_reports_created_at (created_at),
  CONSTRAINT fk_reports_user
    FOREIGN KEY (generated_by) REFERENCES Users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. SystemSettings Table (SOC Engine Configuration)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS SystemSettings (
  id                         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  setting_key                VARCHAR(100) NOT NULL,
  setting_value              JSON NOT NULL,
  updated_by                 BIGINT UNSIGNED NULL,
  updated_at                 DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_system_settings_key (setting_key),
  CONSTRAINT fk_settings_user
    FOREIGN KEY (updated_by) REFERENCES Users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
