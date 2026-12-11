import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';
import { AlertDTO, AlertNotificationsConfig, DetectionMatch } from '../types';
import { logger } from '../utils/logger';
import { settingsService } from './settings.service';

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.smtp.host) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user
        ? {
            user: env.smtp.user,
            pass: env.smtp.pass,
          }
        : undefined,
    });
  }
  return transporter;
}

function shouldTriggerNotification(
  match: DetectionMatch,
  config: AlertNotificationsConfig
): boolean {
  if (config.notifyOnSeverity.includes(match.severity)) {
    return true;
  }
  if (config.notifyOnBruteForce && match.threatType === 'BRUTE_FORCE') {
    return true;
  }
  if (config.notifyOnExcessiveRequests && match.threatType === 'EXCESSIVE_REQUESTS') {
    return true;
  }
  return false;
}

export const notificationService = {
  async sendEmailAlert(
    recipient: string,
    subject: string,
    htmlBody: string,
    textBody: string
  ): Promise<{ sent: boolean; reason?: string }> {
    const mailTransporter = getTransporter();
    if (!mailTransporter) {
      logger.warn('Email alert skipped: SMTP_HOST is not configured', { recipient, subject });
      return { sent: false, reason: 'SMTP_HOST not configured' };
    }

    await mailTransporter.sendMail({
      from: env.smtp.from,
      to: recipient,
      subject,
      text: textBody,
      html: htmlBody,
    });

    logger.info('Email security alert dispatched via Nodemailer', { recipient, subject });
    return { sent: true };
  },

  async sendSlackAlert(
    webhookUrl: string,
    payload: {
      title: string;
      severity: string;
      threatType: string;
      sourceIp: string;
      endpoint: string;
      riskScore: number;
      mitigationAction: string;
      description: string;
    }
  ): Promise<{ sent: boolean; reason?: string }> {
    if (!webhookUrl || !webhookUrl.startsWith('https://')) {
      logger.warn('Slack alert skipped: invalid or missing webhook URL');
      return { sent: false, reason: 'Invalid Slack webhook URL' };
    }

    const color =
      payload.severity === 'CRITICAL'
        ? '#f43f5e'
        : payload.severity === 'HIGH'
          ? '#f97316'
          : '#f59e0b';

    const body = {
      text: `[ThreatLens AI] ${payload.severity} Security Alert: ${payload.title}`,
      attachments: [
        {
          color,
          blocks: [
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: `*${payload.title}*\n${payload.description}`,
              },
            },
            {
              type: 'section',
              fields: [
                { type: 'mrkdwn', text: `*Severity:*\n${payload.severity}` },
                { type: 'mrkdwn', text: `*Risk Score:*\n${payload.riskScore}/100` },
                { type: 'mrkdwn', text: `*Threat Type:*\n${payload.threatType}` },
                { type: 'mrkdwn', text: `*Source IP:*\n\`${payload.sourceIp}\`` },
                { type: 'mrkdwn', text: `*Target:*\n\`${payload.endpoint}\`` },
                { type: 'mrkdwn', text: `*Action:*\n${payload.mitigationAction}` },
              ],
            },
          ],
        },
      ],
    };

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`Slack webhook failed with HTTP ${response.status}`);
    }

    logger.info('Slack security alert dispatched', {
      severity: payload.severity,
      threatType: payload.threatType,
      sourceIp: payload.sourceIp,
    });

    return { sent: true };
  },

  async dispatchForDetection(input: {
    match: DetectionMatch;
    sourceIp: string;
    endpoint: string;
    alert?: AlertDTO;
  }): Promise<void> {
    const { notifications } = await settingsService.getAllSettings();
    if (!shouldTriggerNotification(input.match, notifications)) {
      return;
    }

    const alertCode = input.alert?.alertCode || 'TELEMETRY-EVENT';
    const subject = `[ThreatLens AI][${input.match.severity}] ${input.match.threatType} from ${input.sourceIp}`;
    const textBody = [
      `Alert Code: ${alertCode}`,
      `Title: ${input.match.title}`,
      `Severity: ${input.match.severity} (Risk ${input.match.riskScore}/100)`,
      `Threat Type: ${input.match.threatType}`,
      `Source IP: ${input.sourceIp}`,
      `Target Endpoint: ${input.endpoint}`,
      `Mitigation Action: ${input.match.mitigationAction}`,
      `Rule: ${input.match.matchedRule}`,
      `Payload: ${input.match.matchedPayload}`,
    ].join('\n');

    const htmlBody = `
      <div style="font-family:Inter,Arial,sans-serif;background:#080e1a;color:#e2e8f0;padding:20px;border-radius:12px;">
        <h2 style="color:#22d3ee;margin:0 0 8px 0;">ThreatLens AI — Security Alert</h2>
        <p style="margin:0 0 12px 0;font-size:14px;"><strong>${input.match.title}</strong></p>
        <table style="border-collapse:collapse;font-size:13px;width:100%;">
          <tr><td style="padding:4px 8px;color:#94a3b8;">Alert Code</td><td style="padding:4px 8px;">${alertCode}</td></tr>
          <tr><td style="padding:4px 8px;color:#94a3b8;">Severity</td><td style="padding:4px 8px;color:#fb7185;"><strong>${input.match.severity}</strong> (Risk ${input.match.riskScore}/100)</td></tr>
          <tr><td style="padding:4px 8px;color:#94a3b8;">Vector</td><td style="padding:4px 8px;">${input.match.threatType}</td></tr>
          <tr><td style="padding:4px 8px;color:#94a3b8;">Source IP</td><td style="padding:4px 8px;"><code>${input.sourceIp}</code></td></tr>
          <tr><td style="padding:4px 8px;color:#94a3b8;">Target</td><td style="padding:4px 8px;"><code>${input.endpoint}</code></td></tr>
          <tr><td style="padding:4px 8px;color:#94a3b8;">Mitigation</td><td style="padding:4px 8px;color:#34d399;">${input.match.mitigationAction}</td></tr>
        </table>
      </div>
    `;

    const tasks: Promise<unknown>[] = [];

    if (notifications.emailAlertsEnabled) {
      const recipient = notifications.recipientEmail || env.smtp.defaultRecipient;
      tasks.push(
        this.sendEmailAlert(recipient, subject, htmlBody, textBody).catch((err) => {
          logger.error('Failed to send email security alert', {
            error: err instanceof Error ? err.message : String(err),
          });
        })
      );
    }

    if (notifications.slackWebhookEnabled && notifications.slackWebhookUrl) {
      tasks.push(
        this.sendSlackAlert(notifications.slackWebhookUrl, {
          title: input.match.title,
          severity: input.match.severity,
          threatType: input.match.threatType,
          sourceIp: input.sourceIp,
          endpoint: input.endpoint,
          riskScore: input.match.riskScore,
          mitigationAction: input.match.mitigationAction,
          description: input.match.description,
        }).catch((err) => {
          logger.error('Failed to send Slack security alert', {
            error: err instanceof Error ? err.message : String(err),
          });
        })
      );
    }

    await Promise.all(tasks);
  },

  async sendTestNotification(): Promise<{
    email: { sent: boolean; reason?: string };
    slack: { sent: boolean; reason?: string };
  }> {
    const { notifications } = await settingsService.getAllSettings();
    const recipient = notifications.recipientEmail || env.smtp.defaultRecipient;

    const email = notifications.emailAlertsEnabled
      ? await this.sendEmailAlert(
          recipient,
          '[ThreatLens AI] Test SOC Notification',
          '<p>This is a verified test alert from ThreatLens AI SOC Notification Engine.</p>',
          'This is a verified test alert from ThreatLens AI SOC Notification Engine.'
        )
      : { sent: false, reason: 'Email alerts disabled' };

    const slack =
      notifications.slackWebhookEnabled && notifications.slackWebhookUrl
        ? await this.sendSlackAlert(notifications.slackWebhookUrl, {
            title: 'ThreatLens AI Test Webhook',
            severity: 'HIGH',
            threatType: 'TEST_VERIFICATION',
            sourceIp: '127.0.0.1',
            endpoint: '/api/settings/test-notification',
            riskScore: 75,
            mitigationAction: 'LOGGED',
            description: 'SOC notification pipeline connectivity check succeeded.',
          })
        : { sent: false, reason: 'Slack webhook disabled or URL empty' };

    return { email, slack };
  },
};
