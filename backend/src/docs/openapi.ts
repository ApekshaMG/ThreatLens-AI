export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ThreatLens AI — Web Threat Intelligence API',
    version: '1.1.0',
    description:
      'Production SOC REST & Server-Sent Events (SSE) API for real-time HTTP threat detection, risk scoring, alerting, and security intelligence reporting.',
  },
  servers: [{ url: '/api', description: 'ThreatLens AI API Base' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        summary: 'Comprehensive service & MySQL health status',
        security: [],
        responses: { 200: { description: 'Healthy' }, 503: { description: 'Degraded' } },
      },
    },
    '/health/live': {
      get: {
        summary: 'Liveness probe',
        security: [],
        responses: { 200: { description: 'Alive' } },
      },
    },
    '/health/ready': {
      get: {
        summary: 'Readiness probe (verifies MySQL connection)',
        security: [],
        responses: { 200: { description: 'Ready' }, 503: { description: 'DB unavailable' } },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Register a new SOC analyst account',
        security: [],
        responses: { 201: { description: 'Created' }, 409: { description: 'Email exists' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate and obtain a JWT token',
        security: [],
        responses: { 200: { description: 'Authenticated' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/auth/me': {
      get: { summary: 'Get authenticated analyst profile', responses: { 200: { description: 'Profile' } } },
    },
    '/auth/profile': {
      patch: { summary: 'Update authenticated analyst profile', responses: { 200: { description: 'Updated' } } },
    },
    '/dashboard/summary': {
      get: { summary: 'Fetch KPI metrics, trends, distribution, top sources, and recent alerts/logs', responses: { 200: { description: 'Summary' } } },
    },
    '/analytics/threats': {
      get: { summary: 'Fetch severity breakdown, risk heatmap, threat categories, and forensic timeline', responses: { 200: { description: 'Analytics' } } },
    },
    '/traffic': {
      get: { summary: 'Query paginated and filtered HTTP traffic logs', responses: { 200: { description: 'Traffic list' } } },
    },
    '/traffic/stream': {
      get: { summary: 'Subscribe to real-time SSE events (traffic, detection, alert, dashboard)', responses: { 200: { description: 'text/event-stream' } } },
    },
    '/traffic/ingest': {
      post: { summary: 'Ingest an HTTP traffic payload and run 7-vector threat inspection', responses: { 201: { description: 'Ingested' } } },
    },
    '/traffic/simulate': {
      post: { summary: 'Generate synthetic benign/attack traffic events into the detection pipeline', responses: { 201: { description: 'Simulated' } } },
    },
    '/alerts': {
      get: { summary: 'List security alerts with status/severity filters', responses: { 200: { description: 'Alerts' } } },
    },
    '/alerts/{id}': {
      patch: { summary: 'Update alert status, assignment, or resolution notes', responses: { 200: { description: 'Updated' } } },
    },
    '/alerts/block-ip': {
      post: { summary: 'Add an attacker IP to the edge blocklist', responses: { 200: { description: 'Blocked' } } },
    },
    '/reports': {
      get: { summary: 'List generated intelligence & assessment reports', responses: { 200: { description: 'Reports' } } },
    },
    '/reports/generate': {
      post: { summary: 'Generate a new Executive Summary, Security Assessment, or Threat Intelligence report', responses: { 201: { description: 'Generated' } } },
    },
    '/reports/{id}/export': {
      get: { summary: 'Export a report in pdf, csv, or json format (?format=pdf|csv|json)', responses: { 200: { description: 'File download' } } },
    },
    '/settings': {
      get: { summary: 'Get detection thresholds, notification channels, and blocked IPs', responses: { 200: { description: 'Settings' } } },
    },
    '/settings/thresholds': {
      put: { summary: 'Update detection thresholds', responses: { 200: { description: 'Updated' } } },
    },
    '/settings/notifications': {
      put: { summary: 'Update Email & Slack notification configuration', responses: { 200: { description: 'Updated' } } },
    },
    '/settings/test-notification': {
      post: { summary: 'Send a test Email/Slack alert using configured settings', responses: { 200: { description: 'Dispatched' } } },
    },
  },
};
